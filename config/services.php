<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    /*
    | SISTER web service (Kemdiktisaintek), the source of the employees (SDM)
    | downloaded into sister_accounts. The credentials live only in .env.
    */
    'sister' => [
        'url' => env('SISTER_API_URL', 'https://sister-api.kemdiktisaintek.go.id/ws.php/1.0'),
        'username' => env('SISTER_USERNAME'),
        'password' => env('SISTER_PASSWORD'),
        'id_pengguna' => env('SISTER_ID_PENGGUNA'),
        'timeout' => (int) env('SISTER_TIMEOUT', 120),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
