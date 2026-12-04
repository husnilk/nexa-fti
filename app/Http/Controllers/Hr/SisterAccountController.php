<?php

namespace App\Http\Controllers\Hr;

use App\Actions\SyncSisterAccounts;
use App\Exports\SisterAccountExport;
use App\Http\Controllers\Controller;
use App\Models\SisterAccount;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The employees (SDM) downloaded from SISTER, and the download itself
 * (hr.admin).
 */
class SisterAccountController extends Controller
{
    /**
     * The downloaded employees, searchable by name, id_sdm, NIDN, NIP or
     * NUPTK and filterable by SDM type.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->trim()->value();
        $jenisSdm = $request->string('jenis_sdm')->trim()->value();

        $base = SisterAccount::query()->where('source', SisterAccount::SOURCE_SISTER);

        $accounts = $this->filteredAccounts(clone $base, $search, $jenisSdm)
            ->orderBy('nama_sdm')
            ->paginate(25)
            ->withQueryString();

        return Inertia::render('sister-accounts/index', [
            'accounts' => $accounts,
            'summary' => [
                'total' => (clone $base)->count(),
                'active' => (clone $base)->where('nama_status_aktif', 'Aktif')->count(),
                'last_synced_at' => (clone $base)->max('updated_at'),
            ],
            'types' => (clone $base)
                ->whereNotNull('jenis_sdm')
                ->distinct()
                ->orderBy('jenis_sdm')
                ->pluck('jenis_sdm'),
            'isConfigured' => SyncSisterAccounts::isConfigured(),
            'filters' => ['search' => $search, 'jenis_sdm' => $jenisSdm],
        ]);
    }

    /**
     * Download the SISTER accounts matching the list filters (search and SDM
     * type) as an Excel sheet.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $search = $request->string('search')->trim()->value();
        $jenisSdm = $request->string('jenis_sdm')->trim()->value();

        $accounts = $this->filteredAccounts(
            SisterAccount::query()->where('source', SisterAccount::SOURCE_SISTER),
            $search,
            $jenisSdm,
        )->orderBy('nama_sdm');

        return Excel::download(
            new SisterAccountExport($accounts),
            str(__('SISTER Accounts').' '.now()->format('Y-m-d'))->slug()->append('.xlsx')->toString(),
        );
    }

    /**
     * Scope the SISTER accounts query by search term and SDM type.
     *
     * @param  Builder<SisterAccount>  $query
     * @return Builder<SisterAccount>
     */
    private function filteredAccounts(Builder $query, string $search, string $jenisSdm): Builder
    {
        return $query
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('nama_sdm', 'like', "%{$search}%")
                ->orWhere('id_sdm', 'like', "%{$search}%")
                ->orWhere('nidn', 'like', "%{$search}%")
                ->orWhere('nip', 'like', "%{$search}%")
                ->orWhere('nuptk', 'like', "%{$search}%")))
            ->when($jenisSdm !== '', fn (Builder $query) => $query->where('jenis_sdm', $jenisSdm));
    }

    /**
     * Download the employees from SISTER now.
     */
    public function sync(SyncSisterAccounts $syncSisterAccounts): RedirectResponse
    {
        try {
            $result = $syncSisterAccounts->handle();
        } catch (QueryException $exception) {
            throw $exception;
        } catch (RuntimeException $exception) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $exception->getMessage()]);

            return back();
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Downloaded :total employees from SISTER: :created added, :updated updated.', $result),
        ]);

        return back();
    }
}
