<?php

namespace App\Actions;

use App\Models\Book;
use App\Models\CommunityService;
use App\Models\Employee;
use App\Models\Publication;
use App\Models\Research;
use App\Models\Training;
use Illuminate\Database\Eloquent\Collection;

/**
 * Everything shown on an employee's profile: their personal and employment
 * details with every history, and the activities they took part in. Used by
 * the employee page and by the employee's own dashboard.
 */
class GetEmployeeProfile
{
    /**
     * @return array{employee: Employee, activities: array{trainings: Collection<int, Training>, research: Collection<int, Research>, community_services: Collection<int, CommunityService>, publications: Collection<int, Publication>, books: Collection<int, Book>}}
     */
    public function handle(Employee $employee): array
    {
        return [
            'employee' => $employee->load([
                'user', 'employmentType.employeeType', 'employmentType.employmentContract',
                'supervisor', 'organization:id,name', 'lecturer.functionalPosition', 'staff.position',
                'positionHistories.position', 'educationHistories', 'certifications',
                'functionalHistories.functionalPosition',
                'staff.nomenclatureClassificationHistories.nomenclatureClassification',
                'familyMembers',
                'rankHistories.rank',
            ]),
            'activities' => $this->activities($employee),
        ];
    }

    /**
     * The trainings the employee took and the research, community services,
     * publications and books they took part in, newest first. Members and
     * authors are users, and an employee shares their user's id.
     *
     * @return array{trainings: Collection<int, Training>, research: Collection<int, Research>, community_services: Collection<int, CommunityService>, publications: Collection<int, Publication>, books: Collection<int, Book>}
     */
    private function activities(Employee $employee): array
    {
        return [
            'trainings' => $employee->trainings()
                ->orderByDesc('start_date')
                ->get(['trainings.id', 'title', 'provider', 'location', 'start_date', 'end_date', 'hours', 'source']),
            'research' => Research::query()
                ->whereHas('researchMembers', fn ($query) => $query->where('user_id', $employee->id))
                ->with(['researchMembers' => fn ($query) => $query->where('user_id', $employee->id)->select(['id', 'research_id', 'user_id', 'role'])])
                ->orderByDesc('start_date')
                ->get(['id', 'title', 'start_date', 'end_date', 'funding_source', 'status', 'source']),
            'community_services' => CommunityService::query()
                ->whereHas('communityServiceMembers', fn ($query) => $query->where('user_id', $employee->id))
                ->with(['communityServiceMembers' => fn ($query) => $query->where('user_id', $employee->id)->select(['id', 'community_service_id', 'user_id', 'role'])])
                ->orderByDesc('start_date')
                ->get(['id', 'title', 'location', 'start_date', 'end_date', 'funding_source', 'status', 'source']),
            'publications' => Publication::query()
                ->whereHas('publicationAuthors', fn ($query) => $query->where('user_id', $employee->id))
                ->with(['journalPublication:id,journal_name,quartile', 'conferenceProceeding:id,conference_name'])
                ->orderByDesc('publication_date')
                ->get(['id', 'title', 'publication_date', 'doi', 'source']),
            'books' => Book::query()
                ->whereHas('authors', fn ($query) => $query->whereKey($employee->id))
                ->orderByDesc('publication_year')
                ->get(['id', 'title', 'type', 'publisher', 'publication_year', 'isbn', 'source']),
        ];
    }
}
