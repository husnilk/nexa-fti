import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarDays,
    FileText,
    GraduationCap,
    MapPin,
    NotebookText,
    Pencil,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import TrainingController from '@/actions/App/Http/Controllers/Hr/TrainingController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { show as employeeShow } from '@/routes/employees';
import { index as trainingsIndex } from '@/routes/trainings';
import type { Auth } from '@/types';
import type { Training } from '@/types/hr';
import type { EmployeeOption } from './components/training-form-modal';
import { TrainingFormModal } from './components/training-form-modal';

type PageProps = {
    auth: Auth;
    training: Training;
    employees: EmployeeOption[];
};

export default function TrainingShow({ training, employees }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const canManage = can(auth, 'training.manage');
    const canOpenEmployees = can(auth, 'hr.view');
    const participants = training.employees ?? [];

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    function destroyTraining(): void {
        router.delete(TrainingController.destroy.url(training.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head title={training.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={trainingsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Trainings')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <GraduationCap className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {training.title}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Building2 className="size-3.5" />
                                {training.provider}
                            </span>
                            {training.location && (
                                <span className="inline-flex items-center gap-1.5">
                                    <MapPin className="size-3.5" />
                                    {training.location}
                                </span>
                            )}
                            {training.certificate_url && (
                                <a
                                    href={training.certificate_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 text-primary hover:underline"
                                >
                                    <FileText className="size-3.5" />
                                    {__('View certificate')}
                                </a>
                            )}
                        </div>
                    </div>
                    {canManage && (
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
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="min-w-0 space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Schedule')}
                            icon={<CalendarDays className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-3 gap-px bg-border">
                                <Metric
                                    label={__('Start Date')}
                                    value={formatAttendanceDate(
                                        training.start_date,
                                    )}
                                />
                                <Metric
                                    label={__('End Date')}
                                    value={formatAttendanceDate(
                                        training.end_date,
                                    )}
                                />
                                <Metric
                                    label={__('Hours')}
                                    value={training.hours ?? '—'}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<NotebookText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {training.description || (
                                    <span className="text-muted-foreground">
                                        {__('No description.')}
                                    </span>
                                )}
                            </p>
                        </SectionCard>
                    </div>

                    <SectionCard
                        title={__('Participants')}
                        icon={<Users className="size-4" />}
                        action={
                            <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                                {participants.length}
                            </span>
                        }
                        flush
                    >
                        {participants.length === 0 ? (
                            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                {__('No participants yet.')}
                            </p>
                        ) : (
                            <ul className="divide-y">
                                {participants.map((employee) => {
                                    const content = (
                                        <div className="flex items-center gap-3">
                                            <Avatar className="size-8">
                                                <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                    {getInitials(employee.name)}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {employee.name}
                                                </p>
                                                {employee.emp_number && (
                                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                                        {employee.emp_number}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    );

                                    return (
                                        <li key={employee.id}>
                                            {canOpenEmployees ? (
                                                <Link
                                                    href={employeeShow(
                                                        employee.id,
                                                    )}
                                                    className="block px-6 py-3 transition-colors hover:bg-muted/50"
                                                >
                                                    {content}
                                                </Link>
                                            ) : (
                                                <div className="px-6 py-3">
                                                    {content}
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </SectionCard>
                </div>
            </div>

            <TrainingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                training={training}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Training')}
                description={__(
                    'Delete the training ":title"? Its participant list and certificate file are removed too. This cannot be undone.',
                    {
                        title: training.title,
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyTraining}
            />
        </>
    );
}

TrainingShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Trainings'), href: trainingsIndex() },
        { title: __('Detail'), href: '' },
    ],
};
