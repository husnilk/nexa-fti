/** An employee as listed on the account pages. */
export interface AccountEmployee {
    id: string;
    name: string;
    emp_number: string;
    organization_id?: string | null;
    organization?: { id: string; name: string } | null;
}

/** An account employees can hold in another system, e.g. SSO or a bank. */
export interface Account {
    id: string;
    name: string;
    /** Public URL of the logo; null when there is none. */
    logo_url: string | null;
    /** Base URL of the account's system, e.g. its API server. */
    server_url: string | null;
    employee_accounts_count: number;
    updated_at?: string;
    /** Whether this is the SISTER account, whose downloaded employees have their own page. */
    is_sister?: boolean;
}

/** An employee holding an account, with their id in it. */
export interface AccountHolder {
    id: string;
    employee_account_id: string;
    employee: AccountEmployee;
    updated_at: string;
}

/** An account an employee can be added to from the employee page. */
export type LinkableAccount = Pick<Account, 'id' | 'name' | 'logo_url'>;

/** One of the employee's accounts, with their id in it. */
export interface EmployeeAccountLink {
    id: string;
    employee_account_id: string;
    account: LinkableAccount;
}

/** An account linked to the employee, offered in the synchronize menu. */
export interface SyncAccount {
    id: string;
    name: string;
    logo_url: string | null;
    /** Whether the account can synchronize the employee's data. */
    syncable: boolean;
}

/** An employee (SDM) downloaded from SISTER. */
export interface SisterAccount {
    id: string;
    source: string;
    id_sdm: string;
    nama_sdm: string;
    nidn: string | null;
    nip: string | null;
    nuptk: string | null;
    nama_status_aktif: string | null;
    nama_status_pegawai: string | null;
    jenis_sdm: string | null;
    updated_at: string;
}
