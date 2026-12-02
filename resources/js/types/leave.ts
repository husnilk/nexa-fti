import type { Employee } from './index'; // Wait, let's check where Employee is defined

export type LeaveStatus =
    | 'draft'
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'postponed'
    | 'cancelled';

export type LeaveQuotaUnit = 'DAYS' | 'MONTHS';

export interface LeaveType {
    id: number;
    name: string;
    code: string;
    description?: string;
    default_quota: number;
    unit_quota: LeaveQuotaUnit;
    /** The longest the leave can reach with carry-over or an extension. */
    max_quota: number;
    /** How much of an unused quota may be carried over to the next year. */
    rollover_quota: number;
    requires_attachment: boolean;
    leave_requests_count?: number;
    leave_balances_count?: number;
}

export interface LeaveApproval {
    id: string;
    leave_request_id: string;
    approver_id: string;
    level: number;
    status: 'pending' | 'approved' | 'rejected' | 'postponed' | 'modified';
    notes?: string;
    action_date?: string;
    approver?: Employee;
}

export interface LeaveRequest {
    id: string;
    employee_id: string;
    leave_type_id: number;
    start_date: string;
    end_date: string;
    total_days: number;
    reason: string;
    attachment?: string;
    address_leave?: string;
    contact_leave?: string;
    /** The dates first requested, kept when an approver changed them. */
    original_start_date?: string | null;
    original_end_date?: string | null;
    status: LeaveStatus;
    cancelled_at?: string | null;
    /** What the signed-in employee may still do with their own request. */
    can?: { edit: boolean; cancel: boolean };
    submitted_at?: string;
    approved_at?: string;
    employee?: Employee;
    leave_type?: LeaveType;
    leave_approvals?: LeaveApproval[];
}

/** The signed-in employee as the leave request form shows them. */
export interface LeaveFormEmployee {
    name: string;
    emp_number: string;
    positions: string[];
    organization: string | null;
    rank: string | null;
    join_date: string | null;
    service: { years: number; months: number } | null;
    is_lecturer: boolean;
}

/** How much of a leave type the employee may still take this year. */
export interface LeaveQuota {
    leave_type_id: number;
    unit: LeaveQuotaUnit;
    /** False when the type has no quota, e.g. cuti bersama. */
    limited: boolean;
    entitlement: number;
    rollover: number;
    used: number;
    /** Days left this year; null for leave counted in months or without a quota. */
    available: number | null;
    /** The longest one request may last, for leave counted in months. */
    max_months: number | null;
}

/** A day leave requests do not count: a holiday or cuti bersama. */
export interface ClosedDay {
    date: string;
    name: string;
    is_collective_leave: boolean;
}
