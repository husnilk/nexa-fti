export type EventStatus =
    | 'draft'
    | 'published'
    | 'ongoing'
    | 'completed'
    | 'cancelled';

export type EventType =
    | 'seminar'
    | 'workshop'
    | 'training'
    | 'conference'
    | 'webinar'
    | 'other';

export type DeliveryMode = 'offline' | 'online' | 'hybrid';

export type RegistrationStatus =
    | 'registered'
    | 'attended'
    | 'no_show'
    | 'cancelled';

/** The staff member who organized or published an event. */
export type EventStaff = {
    id: string;
    name: string;
    emp_number?: string | null;
};

/**
 * An event. The loaded `createdBy` and `publishedBy` relations serialize over
 * the `created_by` and `published_by` columns; the ids stay in the `*_id`
 * columns.
 */
export interface Event {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    objectives: string | null;
    event_type: EventType;
    delivery_mode: DeliveryMode;
    start_date: string;
    end_date: string;
    start_time: string | null;
    end_time: string | null;
    venue: string | null;
    online_platform: string | null;
    online_link: string | null;
    quota: number | null;
    registration_deadline: string | null;
    cover_image: string | null;
    banner_image: string | null;
    status: EventStatus;
    created_by: EventStaff | string | null;
    created_by_id: string;
    published_by: EventStaff | string | null;
    published_by_id: string | null;
    published_at: string | null;
    event_registrations_count?: number;
    event_registrations?: EventRegistration[];
    created_at: string;
    updated_at: string;
}

export interface EventRegistration {
    id: number;
    event_id: number;
    user_id: string;
    registration_number: string;
    registered_at: string;
    attendance_status: RegistrationStatus;
    notes: string | null;
    ticket_number: string;
    qr_code: string | null;
    issued_at: string;
    certificate_number: string;
    user?: { id: string; name: string; email: string } | null;
}
