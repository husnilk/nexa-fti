<?php

namespace App\Actions;

use App\Models\Account;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * The SISTER web service. Requests go to the server URL of the account named
 * SISTER (Accounts), or to config services.sister.url when that account has
 * none. The bearer token comes from SisterToken; when SISTER answers 401 the
 * token is refreshed and the request sent once more. Every request is logged
 * (see call()). Every failure is thrown as a
 * RuntimeException with a message that can be shown to the user.
 */
class SisterClient
{
    public function __construct(private SisterToken $tokens) {}

    /**
     * The SISTER server URL, without a trailing slash: the SISTER account's
     * server_url, else config services.sister.url.
     */
    public static function serverUrl(): ?string
    {
        $url = Account::query()->where('name', Account::SISTER)->value('server_url')
            ?: config('services.sister.url');

        return filled($url) ? rtrim((string) $url, '/') : null;
    }

    /**
     * Whether the server URL and every credential needed to authorize is set.
     */
    public static function isConfigured(): bool
    {
        $config = config('services.sister');

        return self::serverUrl() !== null
            && filled($config['username'] ?? null)
            && filled($config['password'] ?? null)
            && filled($config['id_pengguna'] ?? null);
    }

    /**
     * GET an endpoint with the bearer token and return its JSON body. With
     * $notFoundAsNull, a 404 answer returns null instead of failing.
     *
     * @param  array<string, mixed>  $query
     *
     * @throws RuntimeException
     */
    public function get(string $path, array $query = [], bool $notFoundAsNull = false): mixed
    {
        if (! self::isConfigured()) {
            throw new RuntimeException(__('The SISTER credentials are not set. Add SISTER_USERNAME, SISTER_PASSWORD and SISTER_ID_PENGGUNA to the .env file.'));
        }

        return $this->guard(function () use ($path, $query, $notFoundAsNull): mixed {
            $serverUrl = (string) self::serverUrl();
            $response = $this->send($serverUrl, $path, $query, $this->tokens->get($serverUrl));

            if ($response->status() === 401) {
                $response = $this->send($serverUrl, $path, $query, $this->tokens->refresh($serverUrl));
            }

            if ($notFoundAsNull && $response->notFound()) {
                return null;
            }

            return $response->throw()->json();
        });
    }

    /**
     * GET an endpoint with the bearer token. Every request to SISTER other
     * than POST /authorize carries one; an empty token is refused here.
     *
     * @param  array<string, mixed>  $query
     */
    private function send(string $serverUrl, string $path, array $query, string $token): Response
    {
        if (trim($token) === '') {
            throw new RuntimeException(__('SISTER did not return an access token. Check the SISTER credentials.'));
        }

        return self::call($serverUrl, 'GET', $path, $query, $token);
    }

    /**
     * Send one request to SISTER and log it: method, URL, the masked bearer
     * token, status and duration, plus the response body when it failed. The
     * request body (the credentials of POST /authorize) and the body of a
     * successful /authorize (the token) are never logged.
     *
     * @param  array<string, mixed>  $data  the query of a GET, the JSON body otherwise
     *
     * @throws ConnectionException
     */
    public static function call(string $serverUrl, string $method, string $path, array $data = [], ?string $token = null): Response
    {
        $request = Http::baseUrl($serverUrl)
            ->acceptJson()
            ->timeout((int) config('services.sister.timeout', 120))
            ->when($token !== null, fn (PendingRequest $request) => $request->withToken((string) $token));
        $context = [
            'method' => $method,
            'url' => $serverUrl.$path,
            'query' => $method === 'GET' ? $data : null,
            'authorization' => self::maskToken($token),
        ];
        $startedAt = microtime(true);

        try {
            $response = $method === 'GET'
                ? $request->get($path, $data)
                : $request->send($method, $path, ['json' => $data]);
        } catch (ConnectionException $exception) {
            Log::warning('SISTER connection failed', [
                ...$context,
                'duration_ms' => self::elapsed($startedAt),
                'message' => $exception->getMessage(),
            ]);

            throw $exception;
        }

        $context += [
            'status' => $response->status(),
            'duration_ms' => self::elapsed($startedAt),
        ];

        if ($response->failed()) {
            Log::warning('SISTER request failed', [...$context, 'body' => mb_substr($response->body(), 0, 2000)]);
        } else {
            Log::info('SISTER request', $context);
        }

        return $response;
    }

    /**
     * "Bearer …" with the last characters of the token only, or "none".
     */
    public static function maskToken(?string $token): string
    {
        return $token === null || $token === '' ? 'none' : 'Bearer …'.substr($token, -8);
    }

    private static function elapsed(float $startedAt): int
    {
        return (int) round((microtime(true) - $startedAt) * 1000);
    }

    /**
     * Run a request and turn HTTP client failures into user-facing errors.
     *
     * @template T
     *
     * @param  callable(): T  $request
     * @return T
     */
    private function guard(callable $request): mixed
    {
        try {
            return $request();
        } catch (ConnectionException $exception) {
            throw new RuntimeException(__('Could not connect to SISTER. Try again later.'), previous: $exception);
        } catch (RequestException $exception) {
            throw new RuntimeException(__('SISTER rejected the request (HTTP :status).', [
                'status' => $exception->response->status(),
            ]), previous: $exception);
        }
    }
}
