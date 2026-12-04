export type MeetingStatus = 'draft' | 'scheduled' | 'completed' | 'cancelled';
export type MeetingType = 'offline' | 'online' | 'hybrid';
export type MeetingAttendanceStatus = 'invited' | 'attended' | 'absent';
export type MeetingParticipantRole =
    | 'participant'
    | 'moderator'
    | 'speaker'
    | 'note_taker';
export type MeetingGuestRole = 'participant' | 'speaker' | 'guest';
export type MeetingDocumentType =
    | 'photo'
    | 'minutes'
    | 'presentation'
    | 'recording'
    | 'attendance'
    | 'other';
export type MeetingRefreshmentStatus =
    | 'draft'
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'fulfilled';
export type MeetingActionStatus =
    | 'open'
    | 'in_progress'
    | 'completed'
    | 'cancelled';

/** An employee as offered in the meeting pickers. */
export type MeetingEmployee = {
    id: string;
    name: string;
    emp_number: string | null;
};

export type MeetingRoomOption = { id: string; name: string; code: string };
export type MeetingCommitteeOption = { id: string; name: string };

type NamedRef = { id: string; name: string } | null;

export interface MeetingParticipant {
    id: string;
    meeting_id: string;
    user_id: string;
    role: MeetingParticipantRole;
    attendance_status: MeetingAttendanceStatus;
    attendance_method: 'manual' | 'qr_scan';
    check_in_time: string | null;
    check_out_time: string | null;
    notes: string | null;
    user?: NamedRef;
}

export interface MeetingExternalParticipant {
    id: string;
    meeting_id: string;
    name: string;
    institution: string | null;
    email: string | null;
    phone: string | null;
    role: MeetingGuestRole;
    attendance_status: MeetingAttendanceStatus;
    attendance_method: 'manual' | 'qr_scan';
    check_in_time: string | null;
    check_out_time: string | null;
}

export interface MeetingMinute {
    id: string;
    meeting_id: string;
    version: number;
    summary: string;
    decisions: string | null;
    next_actions: string | null;
    approved_at: number | string | null;
    is_final: boolean;
    /** Employee ids; '' when nobody is named. */
    prepared_by_id: string;
    approved_by_id: string;
    /** The loaded relations, which take the column names when serialised. */
    prepared_by?: NamedRef;
    approved_by?: NamedRef;
}

export interface MeetingDocument {
    id: string;
    meeting_id: string;
    title: string;
    document_type: MeetingDocumentType;
    file_path: string;
    uploaded_at: number | string | null;
    uploaded_by_id: string;
    uploaded_by?: NamedRef;
}

export interface MeetingRefreshmentItem {
    id: string;
    meeting_refreshment_request_id: string;
    item_name: string;
    quantity: number;
    estimated_cost: string | null;
    notes: string | null;
}

export interface MeetingRefreshmentRequest {
    id: string;
    meeting_id: string;
    request_date: string;
    participant_count: number;
    notes: string | null;
    status: MeetingRefreshmentStatus;
    approved_at: number | string | null;
    requested_by_id: string;
    approved_by_id: string;
    requested_by?: NamedRef;
    approved_by?: NamedRef;
    meeting_refreshment_items?: MeetingRefreshmentItem[];
}

export interface MeetingActionItem {
    id: string;
    meeting_id: string;
    title: string;
    description: string | null;
    due_date: string | null;
    status: MeetingActionStatus;
    assigned_to_id: string;
    assigned_to?: NamedRef;
}

export interface Meeting {
    id: string;
    committee_id: string | null;
    title: string;
    agenda: string | null;
    meeting_type: MeetingType;
    meeting_date: string;
    start_time: string;
    end_time: string;
    room_id: string | null;
    online_platform: string | null;
    online_link: string | null;
    organizer_id: string | null;
    chairman_id: string | null;
    status: MeetingStatus;
    is_confidential: boolean;
    committee?: { id: string; name: string } | null;
    organizer?: NamedRef;
    chairman?: NamedRef;
    room?: { id: string; name: string; code?: string } | null;
    meeting_participants_count?: number;
    meeting_external_participants_count?: number;
    meeting_participants?: MeetingParticipant[];
    meeting_external_participants?: MeetingExternalParticipant[];
    meeting_minutes?: MeetingMinute[];
    meeting_documents?: MeetingDocument[];
    meeting_refreshment_requests?: MeetingRefreshmentRequest[];
    meeting_action_items?: MeetingActionItem[];
}
