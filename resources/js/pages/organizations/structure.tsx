import { Head, Link, usePage } from '@inertiajs/react';
import {
    Building2,
    ChevronDown,
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    Eye,
    GitBranch,
    List,
    Network,
    Pencil,
    Plus,
    ShieldCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import {
    EmptyState,
    PageHeader,
    Stat,
    StatGroup,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { OrganizationFormModal } from '@/pages/organizations/components/organization-form-modal';
import {
    index as organizationsIndex,
    show as organizationShow,
    structure as organizationsStructure,
} from '@/routes/organizations';
import type { Auth } from '@/types';
import type {
    Organization,
    OrganizationTypeOption,
} from '@/types/organization';

type OrganizationNode = Organization & {
    children: OrganizationNode[];
};

type PageProps = {
    auth: Auth;
    organizations: Organization[];
    organizationTypes: OrganizationTypeOption[];
};

type FormState = {
    organization: Organization | null;
    defaultParentId: string | null;
};

/** Depths below this start collapsed so large trees stay scannable. */
const EXPANDED_DEPTH = 2;

/**
 * Visual tier per depth. The top level is a solid primary bar; each level
 * below steps down in weight (accent, size, padding) so levels read apart.
 */
const TIERS = [
    {
        row: 'border-primary bg-primary px-4 py-3 text-primary-foreground shadow-sm',
        icon: 'size-9 bg-primary-foreground/15 text-primary-foreground',
        iconSize: 'size-5',
        name: 'text-base font-semibold',
        chip: 'border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground',
        muted: 'text-primary-foreground/75',
        action: 'text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground',
        gap: 'space-y-2',
    },
    {
        row: 'border-l-4 border-l-primary bg-card px-4 py-2.5 shadow-xs',
        icon: 'size-8 border border-primary/20 bg-primary/10 text-primary',
        iconSize: 'size-4',
        name: 'text-sm font-semibold text-foreground',
        chip: 'bg-muted text-muted-foreground',
        muted: 'text-muted-foreground',
        action: 'text-muted-foreground hover:text-primary',
        gap: 'space-y-1.5',
    },
    {
        row: 'border-l-4 border-l-primary/40 bg-primary/5 px-3 py-2',
        icon: 'size-7 bg-card text-primary',
        iconSize: 'size-3.5',
        name: 'text-sm font-medium text-foreground',
        chip: 'bg-card text-muted-foreground',
        muted: 'text-muted-foreground',
        action: 'text-muted-foreground hover:text-primary',
        gap: 'space-y-1',
    },
    {
        row: 'border-l-2 border-l-border bg-muted/40 px-3 py-1.5',
        icon: 'size-6 bg-card text-muted-foreground',
        iconSize: 'size-3',
        name: 'text-sm text-foreground',
        chip: 'bg-card text-muted-foreground',
        muted: 'text-muted-foreground',
        action: 'text-muted-foreground hover:text-primary',
        gap: 'space-y-1',
    },
];

function tierFor(depth: number) {
    return TIERS[Math.min(depth, TIERS.length - 1)];
}

function buildOrganizationTree(
    organizations: Organization[],
): OrganizationNode[] {
    const organizationsById = new Map<string, OrganizationNode>();

    organizations.forEach((organization) => {
        organizationsById.set(organization.id, {
            ...organization,
            children: [],
        });
    });

    const roots: OrganizationNode[] = [];

    organizationsById.forEach((organization) => {
        if (organization.parent_id) {
            const parent = organizationsById.get(organization.parent_id);

            if (parent) {
                parent.children.push(organization);

                return;
            }
        }

        roots.push(organization);
    });

    return roots;
}

/** Ids of every node at or below the given depth that has children. */
function collectBranchIds(
    nodes: OrganizationNode[],
    fromDepth: number,
    depth = 0,
): string[] {
    return nodes.flatMap((node) => [
        ...(depth >= fromDepth && node.children.length > 0 ? [node.id] : []),
        ...collectBranchIds(node.children, fromDepth, depth + 1),
    ]);
}

function RowAction({
    label,
    className,
    children,
    ...props
}: {
    label: string;
    className: string;
    children: ReactNode;
} & (
    | { href: string; onClick?: never }
    | { onClick: () => void; href?: never }
)) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    asChild={'href' in props && props.href !== undefined}
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    onClick={props.onClick}
                    className={cn('size-7 cursor-pointer', className)}
                >
                    {props.href !== undefined ? (
                        <Link href={props.href}>{children}</Link>
                    ) : (
                        children
                    )}
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

function OrganizationTreeBranch({
    node,
    depth,
    mayManage,
    collapsed,
    onToggle,
    onAddChild,
    onEdit,
}: {
    node: OrganizationNode;
    depth: number;
    mayManage: boolean;
    collapsed: Set<string>;
    onToggle: (id: string) => void;
    onAddChild: (parent: OrganizationNode) => void;
    onEdit: (organization: OrganizationNode) => void;
}) {
    const tier = tierFor(depth);
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsed.has(node.id);

    return (
        <li className={tier.gap}>
            <div
                className={cn(
                    'group flex min-w-0 items-center gap-2.5 rounded-md border',
                    tier.row,
                    !node.is_active && 'opacity-70',
                )}
            >
                {hasChildren ? (
                    <button
                        type="button"
                        onClick={() => onToggle(node.id)}
                        aria-expanded={!isCollapsed}
                        aria-label={isCollapsed ? __('Expand') : __('Collapse')}
                        className={cn(
                            'flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm',
                            tier.muted,
                        )}
                    >
                        {isCollapsed ? (
                            <ChevronRight className="size-4" />
                        ) : (
                            <ChevronDown className="size-4" />
                        )}
                    </button>
                ) : (
                    <span aria-hidden className="size-5 shrink-0" />
                )}

                <span
                    className={cn(
                        'flex shrink-0 items-center justify-center rounded-md',
                        tier.icon,
                    )}
                >
                    <Building2 className={tier.iconSize} />
                </span>

                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                        href={organizationShow.url(node.id)}
                        className={cn('truncate hover:underline', tier.name)}
                    >
                        {node.name}
                    </Link>
                    <code
                        className={cn(
                            'rounded-sm border px-1.5 py-0.5 text-[11px] font-medium',
                            tier.chip,
                        )}
                    >
                        {node.code}
                    </code>
                    {node.organization_type && (
                        <span
                            className={cn(
                                'hidden rounded-sm border px-1.5 py-0.5 text-[11px] sm:inline',
                                tier.chip,
                            )}
                        >
                            {node.organization_type.name}
                        </span>
                    )}
                    {!node.is_active && (
                        <span
                            className={cn(
                                'rounded-sm border px-1.5 py-0.5 text-[11px] font-medium',
                                tier.chip,
                            )}
                        >
                            {__('Inactive')}
                        </span>
                    )}
                    {hasChildren && (
                        <span
                            className={cn('text-xs tabular-nums', tier.muted)}
                        >
                            {__(':count sub-organizations', {
                                count: node.children.length,
                            })}
                        </span>
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    <RowAction
                        label={__('View')}
                        href={organizationShow.url(node.id)}
                        className={tier.action}
                    >
                        <Eye className="size-4" />
                    </RowAction>
                    {mayManage && (
                        <>
                            <RowAction
                                label={__('Add sub-organization')}
                                onClick={() => onAddChild(node)}
                                className={tier.action}
                            >
                                <Plus className="size-4" />
                            </RowAction>
                            <RowAction
                                label={__('Edit')}
                                onClick={() => onEdit(node)}
                                className={tier.action}
                            >
                                <Pencil className="size-4" />
                            </RowAction>
                        </>
                    )}
                </div>
            </div>

            {hasChildren && !isCollapsed && (
                <ul
                    className={cn(
                        'ml-5 border-l pl-5',
                        depth === 0 ? 'border-primary/40' : 'border-border',
                        tierFor(depth + 1).gap,
                    )}
                >
                    {node.children.map((child) => (
                        <OrganizationTreeBranch
                            key={child.id}
                            node={child}
                            depth={depth + 1}
                            mayManage={mayManage}
                            collapsed={collapsed}
                            onToggle={onToggle}
                            onAddChild={onAddChild}
                            onEdit={onEdit}
                        />
                    ))}
                </ul>
            )}
        </li>
    );
}

export default function OrganizationStructure({
    organizations,
    organizationTypes,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = auth.permissions.includes('organization.manage');

    const organizationTree = buildOrganizationTree(organizations);
    const activeOrganizations = organizations.filter(
        (organization) => organization.is_active,
    ).length;
    const parentOptions = organizations.map(({ id, name }) => ({ id, name }));

    const [collapsed, setCollapsed] = useState<Set<string>>(
        () => new Set(collectBranchIds(organizationTree, EXPANDED_DEPTH)),
    );
    const [form, setForm] = useState<FormState | null>(null);
    const [formKey, setFormKey] = useState(0);

    function toggle(id: string): void {
        setCollapsed((current) => {
            const next = new Set(current);

            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }

            return next;
        });
    }

    function openForm(state: FormState): void {
        setForm(state);
        setFormKey((key) => key + 1);
    }

    const isAllExpanded = collapsed.size === 0;

    return (
        <>
            <Head title={__('Organization Structure')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Organizations')}
                    description={__(
                        'The institutional hierarchy, from top-level units down to their sub-organizations.',
                    )}
                    actions={
                        <>
                            <Button asChild variant="outline">
                                <Link
                                    href={organizationsIndex()}
                                    className="gap-2"
                                >
                                    <List className="size-4" />
                                    {__('List Organizations')}
                                </Link>
                            </Button>
                            {mayManage && (
                                <Button
                                    type="button"
                                    onClick={() =>
                                        openForm({
                                            organization: null,
                                            defaultParentId: null,
                                        })
                                    }
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Organization')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Total organizations')}
                        icon={<Building2 className="size-5" />}
                        value={organizations.length}
                    />
                    <Stat
                        label={__('Root organizations')}
                        icon={<Network className="size-5" />}
                        value={organizationTree.length}
                    />
                    <Stat
                        label={__('Active organizations')}
                        icon={<ShieldCheck className="size-5" />}
                        value={activeOrganizations}
                    />
                </StatGroup>

                <section className="overflow-hidden rounded-lg border bg-card shadow-xs">
                    <header className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                            <GitBranch className="size-4 text-primary" />
                            {__('Organization Structure')}
                        </h2>
                        {organizationTree.length > 0 && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                    setCollapsed(
                                        isAllExpanded
                                            ? new Set(
                                                  collectBranchIds(
                                                      organizationTree,
                                                      0,
                                                  ),
                                              )
                                            : new Set(),
                                    )
                                }
                                className="cursor-pointer gap-1.5 self-start sm:self-auto"
                            >
                                {isAllExpanded ? (
                                    <ChevronsDownUp className="size-4" />
                                ) : (
                                    <ChevronsUpDown className="size-4" />
                                )}
                                {isAllExpanded
                                    ? __('Collapse all')
                                    : __('Expand all')}
                            </Button>
                        )}
                    </header>

                    {organizationTree.length === 0 ? (
                        <EmptyState
                            icon={<Network className="size-6" />}
                            title={__('No organizations yet')}
                            description={__(
                                'Add the first organization to get started.',
                            )}
                        />
                    ) : (
                        <ul className="space-y-3 p-4">
                            {organizationTree.map((organization) => (
                                <OrganizationTreeBranch
                                    key={organization.id}
                                    node={organization}
                                    depth={0}
                                    mayManage={mayManage}
                                    collapsed={collapsed}
                                    onToggle={toggle}
                                    onAddChild={(parent) =>
                                        openForm({
                                            organization: null,
                                            defaultParentId: parent.id,
                                        })
                                    }
                                    onEdit={(organization) =>
                                        openForm({
                                            organization,
                                            defaultParentId: null,
                                        })
                                    }
                                />
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            {mayManage && form && (
                <OrganizationFormModal
                    key={formKey}
                    open
                    onOpenChange={(open) => !open && setForm(null)}
                    organization={form.organization}
                    defaultParentId={form.defaultParentId}
                    organizationTypes={organizationTypes}
                    parentOptions={parentOptions}
                />
            )}
        </>
    );
}

OrganizationStructure.layout = {
    breadcrumbs: [
        {
            title: __('Organizations'),
            href: organizationsStructure(),
        },
    ],
};
