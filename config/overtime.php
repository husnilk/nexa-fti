<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Office Hours
    |--------------------------------------------------------------------------
    |
    | The office hours of each working day, keyed by ISO weekday (1 = Monday,
    | 5 = Friday). Overtime may not overlap them. Days left out, such as the
    | weekend, are days off, as are the dates listed under Holidays.
    |
    */

    'office_hours' => [
        1 => ['07:30', '16:00'],
        2 => ['07:30', '16:00'],
        3 => ['07:30', '16:00'],
        4 => ['07:30', '16:00'],
        5 => ['07:30', '16:30'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Overtime Duration
    |--------------------------------------------------------------------------
    |
    | The shortest and longest overtime, in hours, on a working day and on a
    | day off (weekend or holiday).
    |
    */

    'min_hours' => 2,

    'max_hours' => [
        'workday' => 4,
        'day_off' => 8,
    ],

];
