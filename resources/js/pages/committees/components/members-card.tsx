import { useForm } from '@inertiajs/react';
import { Crown, Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
    destroy as memberDestroy,
    store as memberStore,
    update as memberUpdate,
} from '@/actions/App/Http/Controllers/CommitteeMemberController';
import { SectionCard, SegmentedControl } from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import {
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type { CommitteeEmployee, CommitteeMember } from '@/types';
import { memberName, RowMenu } from './committee-utils';
import { useRecordDelete } from './use-record-delete';

const NO_SUPERVISOR = 'none';

type Kind = 'staff' | 'external';

/**
 * Add a staff member or an outsider to the committee, or change a member's
 * role, leadership and supervisor. Mount with a fresh `key` per open.
 */
function MemberFormModal({
    open,
    onOpenChange,
    committeeId,
    member,
    members,
    candidates,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committeeId: string;
    member: CommitteeMember | null;
    members: CommitteeMember[];
    candidates: CommitteeEmployee[];
}) {
    const [kind, setKind] = useState<Kind>('staff');
    const { data, setData, post, patch, processing, errors, transform } =
        useForm({
            committee_id: committeeId,
            user_id: '',
            external_name: '',
            role: member?.role ?? '',
            is_leader: member?.is_leader ?? false,
            supervisor_id: member?.supervisor_id ?? '',
        });

    const supervisors = members.filter((other) => other.id !== member?.id);

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (member) {
            patch(memberUpdate.url(member.id), options);

            return;
        }

        transform((form) => ({
            ...form,
            user_id: kind === 'staff' ? form.user_id : '',
            external_name: kind === 'external' ? form.external_name : '',
        }));
        post(memberStore.url(), options);
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={member ? __('Edit Member') : __('Add Member')}
            description={
                member
                    ? __("Change :name's role on the committee.", {
                          name: memberName(member),
                      })
                    : __(
                          'Choose a staff member, or name someone from outside the faculty.',
                      )
            }
            processing={processing}
            onSubmit={handleSubmit}
            submitLabel={member ? __('Save') : __('Add Member')}
        >
            {!member && (
                <>
                    <SegmentedControl<Kind>
                        value={kind}
                        onChange={setKind}
                        options={[
                            { value: 'staff', label: __('Staff') },
                            { value: 'external', label: __('External') },
                        ]}
                    />
                    {kind === 'staff' ? (
                        <FormField
                            id="member-person"
                            label={__('Staff Member')}
                            error={errors.user_id}
                        >
                            <PersonCombobox
                                id="member-person"
                                people={candidates}
                                value={data.user_id}
                                onChange={(value) => setData('user_id', value)}
                            />
                        </FormField>
                    ) : (
                        <FormField
                            id="member-external"
                            label={__('Name')}
                            error={errors.external_name ?? errors.user_id}
                        >
                            <Input
                                id="member-external"
                                value={data.external_name}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('external_name', e.target.value)
                                }
                                required
                            />
                        </FormField>
                    )}
                </>
            )}

            <FormField id="member-role" label={__('Role')} error={errors.role}>
                <Input
                    id="member-role"
                    value={data.role}
                    maxLength={255}
                    onChange={(e) => setData('role', e.target.value)}
                    placeholder={__('e.g. Secretary, Treasurer')}
                    required
                />
            </FormField>

            <FormField
                id="member-supervisor"
                label={__('Reports To')}
                error={errors.supervisor_id}
                optional
            >
                <Select
                    value={data.supervisor_id || NO_SUPERVISOR}
                    onValueChange={(value) =>
                        setData(
                            'supervisor_id',
                            value === NO_SUPERVISOR ? '' : value,
                        )
                    }
                >
                    <SelectTrigger id="member-supervisor">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NO_SUPERVISOR}>
                            {__('No one')}
                        </SelectItem>
                        {supervisors.map((other) => (
                            <SelectItem key={other.id} value={other.id}>
                                {memberName(other)} · {other.role}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </FormField>

            <div className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
                <div className="space-y-0.5">
                    <Label htmlFor="member-leader">{__('Leader')}</Label>
                    <p className="text-xs text-muted-foreground">
                        {__('Leads the committee alongside the chairman.')}
                    </p>
                </div>
                <Switch
                    id="member-leader"
                    checked={data.is_leader}
                    onCheckedChange={(checked) => setData('is_leader', checked)}
                />
            </div>
        </RecordFormDialog>
    );
}

/** The committee's members, leaders first, managed through pop-ups. */
export function MembersCard({
    committeeId,
    members,
    employees,
    mayManage,
}: {
    committeeId: string;
    members: CommitteeMember[];
    employees: CommitteeEmployee[];
    mayManage: boolean;
}) {
    const getInitials = useInitials();
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<CommitteeMember | null>(null);
    const { confirm, dialog } = useRecordDelete();

    const memberIds = new Set(members.map((member) => member.user_id));
    const candidates = employees.filter((person) => !memberIds.has(person.id));
    const byId = new Map(members.map((member) => [member.id, member]));

    function openForm(member: CommitteeMember | null): void {
        setEditing(member);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    return (
        <>
            <SectionCard
                title={__('Members (:count)', { count: members.length })}
                icon={<Users className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openForm(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <UserPlus className="size-3.5" />
                            {__('Add')}
                        </Button>
                    )
                }
            >
                {members.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No members added yet.')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {members.map((member) => {
                            const supervisor = member.supervisor_id
                                ? byId.get(member.supervisor_id)
                                : undefined;

                            return (
                                <li
                                    key={member.id}
                                    className="flex items-center gap-3 px-6 py-3"
                                >
                                    <Avatar className="size-9">
                                        <AvatarFallback className="bg-primary/10 text-xs text-primary">
                                            {getInitials(memberName(member))}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <p className="truncate text-sm font-medium text-foreground">
                                                {memberName(member)}
                                            </p>
                                            {member.is_leader && (
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1 text-[11px] font-normal text-amber-700 dark:text-amber-400"
                                                >
                                                    <Crown className="size-3" />
                                                    {__('Leader')}
                                                </Badge>
                                            )}
                                            {!member.user_id && (
                                                <Badge
                                                    variant="outline"
                                                    className="text-[11px] font-normal text-muted-foreground"
                                                >
                                                    {__('External')}
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {member.role}
                                            {supervisor &&
                                                ` · ${__('reports to :name', {
                                                    name: memberName(
                                                        supervisor,
                                                    ),
                                                })}`}
                                        </p>
                                    </div>
                                    {mayManage && (
                                        <RowMenu
                                            actions={[
                                                {
                                                    label: __('Edit'),
                                                    icon: (
                                                        <Pencil className="size-4" />
                                                    ),
                                                    onSelect: () =>
                                                        openForm(member),
                                                },
                                                {
                                                    label: __('Remove'),
                                                    icon: (
                                                        <Trash2 className="size-4" />
                                                    ),
                                                    destructive: true,
                                                    onSelect: () =>
                                                        confirm({
                                                            url: memberDestroy.url(
                                                                member.id,
                                                            ),
                                                            title: __(
                                                                'Remove Member',
                                                            ),
                                                            description: __(
                                                                'Remove :name from the committee? Tasks assigned to them become unassigned.',
                                                                {
                                                                    name: memberName(
                                                                        member,
                                                                    ),
                                                                },
                                                            ),
                                                        }),
                                                },
                                            ]}
                                        />
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </SectionCard>

            <MemberFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                committeeId={committeeId}
                member={editing}
                members={members}
                candidates={candidates}
            />

            {dialog}
        </>
    );
}
