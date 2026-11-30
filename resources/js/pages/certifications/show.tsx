import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Award,
    Building2,
    CalendarDays,
    FileText,
    Hash,
    Pencil,
    Trash2,
    User,
} from 'lucide-react';
import { useState } from 'react';
import CertificationController from '@/actions/App/Http/Controllers/CertificationController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as certificationsIndex } from '@/routes/certifications';
import { show as employeeShow } from '@/routes/employees';
import type { Certification } from '@/types/hr';
import type { EmployeeOption } from './components/certification-form-modal';
import { CertificationFormModal } from './components/certification-form-modal';
import { ValidityBadge, validityOf } from './components/certification-validity';

type PageProps = {
    certification: Certification;
    expiringDays: number;
    employees: EmployeeOption[];
};

export default function CertificationShow({
    certification,
    expiringDays,
    employees,
}: PageProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const employee = certification.employee;

    function destroyCertification(): void {
        router.delete(CertificationController.destroy.url(certification.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head title={certification.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={certificationsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Certifications')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Award className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {certification.name}
                            </h1>
                            <ValidityBadge
                                validity={validityOf(
                                    certification.expiry_date,
                                    expiringDays,
                                )}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Building2 className="size-3.5" />
                                {certification.institution}
                            </span>
                            {certification.certification_number && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Hash className="size-3.5" />
                                    <span className="font-mono">
                                        {certification.certification_number}
                                    </span>
                                </span>
                            )}
                            {employee && (
                                <Link
                                    href={employeeShow(employee.id)}
                                    className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                                >
                                    <User className="size-3.5" />
                                    {employee.name}
                                </Link>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setFormKey((key) => key + 1);
                                setFormOpen(true);
                            }}
                            className="cursor-pointer gap-2"
                        >
                            <Pencil className="size-4" />
                            {__('Edit')}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setDeleteOpen(true)}
                            className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                        >
                            <Trash2 className="size-4" />
                            {__('Delete')}
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <SectionCard
                        title={__('Validity')}
                        icon={<CalendarDays className="size-4" />}
                        flush
                    >
                        <div className="grid grid-cols-2 gap-px bg-border">
                            <Metric
                                label={__('Issue Date')}
                                value={formatAttendanceDate(
                                    certification.issue_date,
                                )}
                            />
                            <Metric
                                label={__('Expiry Date')}
                                value={
                                    certification.expiry_date
                                        ? formatAttendanceDate(
                                              certification.expiry_date,
                                          )
                                        : __('No Expiry')
                                }
                            />
                        </div>
                    </SectionCard>

                    <div className="lg:col-span-2">
                        <SectionCard
                            title={__('Certificate File')}
                            icon={<FileText className="size-4" />}
                        >
                            {certification.certificate_url ? (
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-sm text-muted-foreground">
                                        {__(
                                            'A copy of the certificate is on file.',
                                        )}
                                    </p>
                                    <Button
                                        variant="outline"
                                        asChild
                                        className="cursor-pointer gap-2"
                                    >
                                        <a
                                            href={certification.certificate_url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <FileText className="size-4" />
                                            {__('Open Certificate')}
                                        </a>
                                    </Button>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {__(
                                        'No certificate file uploaded. Edit the certification to add one.',
                                    )}
                                </p>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <CertificationFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                certification={certification}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Certification')}
                description={__(
                    'Delete the certification ":name" held by :employee? Its certificate file is removed too. This cannot be undone.',
                    {
                        name: certification.name,
                        employee: employee?.name ?? '',
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyCertification}
            />
        </>
    );
}

CertificationShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Certifications'), href: certificationsIndex() },
        { title: __('Detail'), href: '' },
    ],
};
