<?php

namespace App\Actions;

use Carbon\CarbonImmutable;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use RuntimeException;

/**
 * Keeps the SISTER bearer token (a JWT) of each server. It hands out the
 * stored token while it is valid and requests a new one from POST /authorize
 * when there is none or it has expired. The token is stored encrypted in the
 * cache until its exp claim, minus a margin so a request never leaves with a
 * token that expires on the way. A token whose expiry cannot be read is kept
 * for FALLBACK_TTL_SECONDS.
 */
class SisterToken
{
    public const CACHE_KEY = 'sister.token';

    /** Seconds before the exp claim at which the token counts as expired. */
    public const EXPIRY_MARGIN_SECONDS = 60;

    /** How long to keep a token whose expiry cannot be read. */
    public const FALLBACK_TTL_SECONDS = 600;

    /**
     * A valid token of the server, from the store or else from SISTER.
     *
     * @throws ConnectionException|RequestException|RuntimeException
     */
    public function get(string $serverUrl): string
    {
        return $this->stored($serverUrl) ?? $this->refresh($serverUrl);
    }

    /**
     * Request a new token from SISTER and store it in place of the old one.
     *
     * @throws ConnectionException|RequestException|RuntimeException
     */
    public function refresh(string $serverUrl): string
    {
        $token = $this->authorize($serverUrl);
        $this->store($serverUrl, $token);

        return $token;
    }

    /**
     * Drop the stored token of the server, e.g. after SISTER rejected it.
     */
    public function forget(string $serverUrl): void
    {
        Cache::forget(self::cacheKey($serverUrl));
    }

    public static function cacheKey(string $serverUrl): string
    {
        return self::CACHE_KEY.':'.md5($serverUrl);
    }

    /**
     * When the token expires, from the exp claim of its JWT payload; null
     * when the token is not a JWT or has no exp claim.
     */
    public static function expiresAt(string $token): ?CarbonImmutable
    {
        $segments = explode('.', $token);

        if (count($segments) !== 3) {
            return null;
        }

        $payload = base64_decode(strtr($segments[1], '-_', '+/'), true);
        $claims = $payload === false ? null : json_decode($payload, true);
        $expiry = is_array($claims) ? ($claims['exp'] ?? null) : null;

        return is_numeric($expiry) ? CarbonImmutable::createFromTimestamp((int) $expiry) : null;
    }

    /**
     * Whether the token has expired or expires within the margin.
     */
    public static function isExpired(string $token): bool
    {
        $expiresAt = self::expiresAt($token);

        return $expiresAt !== null && $expiresAt->subSeconds(self::EXPIRY_MARGIN_SECONDS)->isPast();
    }

    /**
     * The stored token of the server while it is still valid.
     */
    private function stored(string $serverUrl): ?string
    {
        $encrypted = Cache::get(self::cacheKey($serverUrl));

        if (! is_string($encrypted)) {
            return null;
        }

        try {
            $token = Crypt::decryptString($encrypted);
        } catch (DecryptException) {
            $this->forget($serverUrl);

            return null;
        }

        if (self::isExpired($token)) {
            $this->forget($serverUrl);

            return null;
        }

        return $token;
    }

    /**
     * Store the token until it expires; an already expired token is not kept.
     */
    private function store(string $serverUrl, string $token): void
    {
        $expiresAt = self::expiresAt($token);
        $seconds = $expiresAt === null
            ? self::FALLBACK_TTL_SECONDS
            : (int) now()->diffInSeconds($expiresAt->subSeconds(self::EXPIRY_MARGIN_SECONDS), false);

        if ($seconds <= 0) {
            $this->forget($serverUrl);

            return;
        }

        Cache::put(self::cacheKey($serverUrl), Crypt::encryptString($token), $seconds);
    }

    /**
     * A new token from POST /authorize with the credentials from .env.
     *
     * @throws ConnectionException|RequestException|RuntimeException
     */
    private function authorize(string $serverUrl): string
    {
        $response = SisterClient::call($serverUrl, 'POST', '/authorize', [
            'username' => config('services.sister.username'),
            'password' => config('services.sister.password'),
            'id_pengguna' => config('services.sister.id_pengguna'),
        ])->throw();

        $token = $response->json('token') ?? $response->json('access_token');

        if (! is_string($token) || $token === '') {
            throw new RuntimeException(__('SISTER did not return an access token. Check the SISTER credentials.'));
        }

        return $token;
    }
}
