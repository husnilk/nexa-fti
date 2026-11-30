import { router, useForm } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Save,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { SectionCard } from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import type { AcademicPerson, AcademicUser } from '@/types';
import { PersonCombobox } from './person-combobox';

export type TeamMember = {
    id: string;
    user_id: string;
    role: string | null;
    user?: AcademicUser | null;
};

/** Where a project's members are saved; the project is named by `parentField`. */
export type TeamEndpoints = {
    parentField: 'research_id' | 'community_service_id';
    parentId: string;
    storeUrl: string;
    updateUrl: (memberId: string) => string;
    destroyUrl: (memberId: string) => string;
};

/**
 * Add a member with a role, or change an existing member's role. Mount with a
 * fresh `key` per open.
 */
function MemberFormModal({
    open,
    onOpenChange,
    member,
    people,
    endpoints,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    member: TeamMember | null;
    people: AcademicPerson[];
    endpoints: TeamEndpoints;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        [endpoints.parentField]: endpoints.parentId,
        user_id: member?.user_id ?? '',
        role: member?.role ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (member) {
            patch(endpoints.updateUrl(member.id), options);
        } else {
            post(endpoints.storeUrl, options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {member ? __('Edit Member') : __('Add Member')}
                        </DialogTitle>
                        <DialogDescription>
                            {member
                                ? __(
                                      'Change the role :name plays in the project.',
                                      {
                                          name: member.user?.name ?? '',
                                      },
                                  )
                                : __(
                                      'Choose a person and the role they play in the project.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    {!member && (
                        <div className="grid gap-2">
                            <Label htmlFor="member-person">
                                {__('Person')}
                            </Label>
                            <PersonCombobox
                                id="member-person"
                                people={people}
                                value={String(data.user_id)}
                                onChange={(value) => setData('user_id', value)}
                            />
                            <InputError message={errors.user_id} />
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="member-role">{__('Role')}</Label>
                        <Input
                            id="member-role"
                            value={String(data.role)}
                            maxLength={255}
                            onChange={(e) => setData('role', e.target.value)}
                            placeholder={__('e.g. Lead Researcher, Assistant')}
                        />
                        <InputError message={errors.role} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing || data.user_id === ''}
                            className="cursor-pointer gap-2"
                        >
                            {member ? (
                                <Save className="size-4" />
                            ) : (
                                <UserPlus className="size-4" />
                            )}
                            {member ? __('Save') : __('Add Member')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/** A project's team: who is on it and in what role, managed through pop-ups. */
export function TeamMembersCard({
    members,
    people,
    mayManage,
    endpoints,
}: {
    members: TeamMember[];
    people: AcademicPerson[];
    mayManage: boolean;
    endpoints: TeamEndpoints;
}) {
    const getInitials = useInitials();

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<TeamMember | null>(null);
    const [removing, setRemoving] = useState<TeamMember | null>(null);
    const [isRemoving, setIsRemoving] = useState(false);

    const memberIds = new Set(members.map((member) => member.user_id));
    const candidates = people.filter((person) => !memberIds.has(person.id));

    function openForm(member: TeamMember | null): void {
        setEditing(member);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmRemove(): void {
        if (!removing) {
            return;
        }

        router.delete(endpoints.destroyUrl(removing.id), {
            preserveScroll: true,
            onStart: () => setIsRemoving(true),
            onFinish: () => {
                setIsRemoving(false);
                setRemoving(null);
            },
        });
    }

    return (
        <>
            <SectionCard
                title={__('Team Members (:count)', { count: members.length })}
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
                        {__('No team members added yet.')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {members.map((member) => (
                            <li
                                key={member.id}
                                className="flex items-center gap-3 px-6 py-3"
                            >
                                <Avatar className="size-9">
                                    <AvatarFallback className="bg-primary/10 text-xs text-primary">
                                        {getInitials(member.user?.name ?? '?')}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {member.user?.name ?? __('Unknown')}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {member.role || __('Member')}
                                    </p>
                                </div>
                                {mayManage && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={__('Actions')}
                                                className="size-8 cursor-pointer text-muted-foreground"
                                            >
                                                <MoreHorizontal className="size-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                            align="end"
                                            className="w-44"
                                        >
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    openForm(member)
                                                }
                                                className="cursor-pointer"
                                            >
                                                <Pencil className="size-4" />
                                                {__('Edit Role')}
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    setRemoving(member)
                                                }
                                                className="cursor-pointer text-destructive focus:text-destructive"
                                            >
                                                <Trash2 className="size-4" />
                                                {__('Remove')}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <MemberFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                member={editing}
                people={candidates}
                endpoints={endpoints}
            />

            <ConfirmDeleteDialog
                open={removing !== null}
                title={__('Remove Member')}
                description={__('Remove :name from the team?', {
                    name: removing?.user?.name ?? '',
                })}
                processing={isRemoving}
                onCancel={() => setRemoving(null)}
                onConfirm={confirmRemove}
            />
        </>
    );
}
