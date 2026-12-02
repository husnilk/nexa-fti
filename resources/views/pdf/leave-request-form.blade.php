@php
    $check = '<span class="mark">&#10004;</span>';
    $sign = '<span class="sign">&#10004;</span>';
    $columns = ['approved' => 'DISETUJUI', 'modified' => 'PERUBAHAN ****', 'postponed' => 'DITANGGUHKAN ****', 'rejected' => 'TIDAK DISETUJUI ****'];
    $service = $employee['service'] ? "{$employee['service']['years']} tahun {$employee['service']['months']} bulan" : '';
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Formulir Permintaan dan Pemberian Cuti</title>
    <style>
        @page { margin: 0.9cm 1.5cm 0.6cm 1.8cm; }
        body { font-family: "Times New Roman", Times, serif; font-size: 10pt; line-height: 1.15; color: #000; }
        .mark { font-family: "DejaVu Sans", sans-serif; font-size: 11pt; }
        .sign { font-family: "DejaVu Sans", sans-serif; font-size: 24pt; line-height: 1; color: #15803d; }
        .addressee { margin-left: 62%; line-height: 1.25; }
        h1 { text-align: center; font-size: 11pt; font-weight: bold; margin: 4px 0 10px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 11px; }
        td, th { border: 1px solid #000; padding: 1px 5px; vertical-align: top; }
        th { text-align: left; font-weight: normal; }
        .center { text-align: center; }
        .reason { height: 30px; }
        .decision td { text-align: center; }
        .decision .box { height: 56px; vertical-align: bottom; }
        .decision .note { font-size: 8.5pt; text-align: left; }
        .footer { width: 100%; border: 0; margin-top: 2px; }
        .footer td { border: 0; padding: 0; }
        .legend { font-family: Helvetica, Arial, sans-serif; font-size: 6.5pt; line-height: 1.2; }
        .legend td { border: 0; padding: 0 4px 0 0; }
        .applicant { font-family: Helvetica, Arial, sans-serif; font-size: 10pt; text-align: center; }
        u { text-decoration: underline; }
    </style>
</head>
<body>
    <div class="addressee">
        Padang, {{ $date }}<br>
        Kepada<br>
        Yth. Dekan Fakultas Teknologi Informasi<br>
        di Padang
    </div>

    <h1>FORMULIR PERMINTAAN DAN PEMBERIAN CUTI</h1>

    <table>
        <tr><th colspan="4">I.&nbsp; DATA PEGAWAI</th></tr>
        <tr>
            <td style="width: 13%">Nama</td>
            <td style="width: 42%">{{ $employee['name'] }}</td>
            <td style="width: 14%">NIP</td>
            <td>{{ $employee['emp_number'] }}</td>
        </tr>
        <tr>
            <td>Jabatan</td>
            <td>{{ $employee['positions']->implode(', ') }}</td>
            <td>Gol./Ruang</td>
            <td>{{ $employee['rank'] }}</td>
        </tr>
        <tr>
            <td>Unit Kerja</td>
            <td>{{ $employee['organization'] }}</td>
            <td>Masa Kerja</td>
            <td>{{ $service }}</td>
        </tr>
    </table>

    <table>
        <tr><th colspan="4">II.&nbsp; JENIS CUTI YANG DIAMBIL **</th></tr>
        @foreach (array_chunk($leaveTypes, 2, true) as $pair)
            <tr>
                @foreach ($pair as $code => $label)
                    <td style="width: 34%">{{ $label }}</td>
                    <td class="center" style="width: 16%">{!! $chosenCode === $code ? $check : '' !!}</td>
                @endforeach
            </tr>
        @endforeach
    </table>

    <table>
        <tr><th>III.&nbsp; ALASAN CUTI</th></tr>
        <tr><td class="reason">{{ $leaveRequest->reason }}</td></tr>
    </table>

    <table>
        <tr><th colspan="6">IV.&nbsp; LAMANYA CUTI</th></tr>
        <tr>
            <td class="center" style="width: 11%">Selama</td>
            <td style="width: 28%">{{ $duration }}</td>
            <td class="center" style="width: 20%">Mulai tanggal</td>
            <td style="width: 17%">{{ $leaveRequest->start_date->locale('id')->translatedFormat('j F Y') }}</td>
            <td class="center" style="width: 7%">s/d</td>
            <td>{{ $leaveRequest->end_date->locale('id')->translatedFormat('j F Y') }}</td>
        </tr>
    </table>

    <table>
        <tr><th colspan="5">V.&nbsp; CATATAN CUTI ***</th></tr>
        <tr>
            <td colspan="3">CUTI TAHUNAN</td>
            <td style="width: 38%">CUTI BESAR</td>
            <td style="width: 10%"></td>
        </tr>
        <tr>
            <td class="center" style="width: 12%">Tahun</td>
            <td class="center" style="width: 10%">Sisa</td>
            <td class="center">Keterangan</td>
            <td>CUTI SAKIT</td>
            <td></td>
        </tr>
        @foreach (['N-2' => 'CUTI MELAHIRKAN', 'N-1' => 'CUTI KARENA ALASAN PENTING', 'N' => 'CUTI DI LUAR TANGGUNGAN NEGARA'] as $label => $other)
            <tr>
                <td>{{ $label }}</td>
                <td class="center">{{ $annualRemaining[$label] ?? '' }}</td>
                <td>{{ $year - ['N-2' => 2, 'N-1' => 1, 'N' => 0][$label] }}</td>
                <td>{{ $other }}</td>
                <td></td>
            </tr>
        @endforeach
    </table>

    <table>
        <tr><th colspan="3">VI.&nbsp; ALAMAT SELAMA MENJALANKAN CUTI</th></tr>
        <tr>
            <td rowspan="2" style="width: 58%">{{ $leaveRequest->address_leave }}</td>
            <td style="width: 9%">TELP</td>
            <td>{{ $leaveRequest->contact_leave }}</td>
        </tr>
        <tr><td colspan="2" style="height: 14px"></td></tr>
    </table>

    @foreach ([['VII.&nbsp; PERTIMBANGAN ATASAN LANGSUNG **', $supervisor], ['VIII. KEPUTUSAN PEJABAT YANG BERWENANG MEMBERIKAN CUTI **', $official]] as [$title, $decision])
        <table class="decision">
            <tr><th colspan="4">{!! $title !!}</th></tr>
            <tr>
                @foreach ($columns as $label)
                    <td style="width: {{ $loop->first ? 31 : 23 }}%">{{ $label }}</td>
                @endforeach
            </tr>
            <tr>
                @foreach ($columns as $status => $label)
                    <td class="note">
                        @if ($decision && $decision['status'] === $status && ($decision['notes'] || $decision['changed_dates']))
                            {{ $decision['notes'] }}
                            @if ($status === 'modified' && $decision['changed_dates'])
                                <br><em>{{ $decision['changed_dates'] }}</em>
                            @endif
                        @else
                            &nbsp;
                        @endif
                    </td>
                @endforeach
            </tr>
            <tr>
                @foreach ($columns as $status => $label)
                    <td class="box">
                        @if ($decision && $decision['status'] === $status)
                            {!! $sign !!}<br>
                            <span style="font-size: 8.5pt">{{ $decision['date'] }}</span><br>
                        @endif
                        @if ($loop->first && $decision)
                            <u>({{ $decision['name'] }})</u><br>
                            NIP {{ $decision['emp_number'] }}
                        @endif
                    </td>
                @endforeach
            </tr>
        </table>
    @endforeach

    <table class="footer">
        <tr>
            <td style="width: 62%">
                <table class="legend">
                    <tr><td colspan="2">Catatan:</td></tr>
                    <tr><td>*</td><td>Coret yang tidak perlu</td></tr>
                    <tr><td>**</td><td>Pilih salah satu dengan memberi tanda centang (<span class="mark" style="font-size: 6.5pt">&#10004;</span>)</td></tr>
                    <tr><td>***</td><td>Diisi oleh pejabat yang menangani bidang kepegawaian sebelum PNS mengajukan cuti</td></tr>
                    <tr><td>****</td><td>Diberi tanda centang dan alasannya</td></tr>
                    <tr><td>N</td><td>= Cuti tahun berjalan</td></tr>
                    <tr><td>N-1</td><td>= Sisa cuti 1 tahun sebelumnya</td></tr>
                    <tr><td>N-2</td><td>= Sisa cuti 2 tahun sebelumnya</td></tr>
                </table>
            </td>
            <td class="applicant">
                Yang memohon<br>
                <div style="height: 38px; padding-top: 4px">{!! $isSubmitted ? $sign : '' !!}</div>
                <u>{{ $employee['name'] }}</u><br>
                NIP. {{ $employee['emp_number'] }}
            </td>
        </tr>
    </table>
</body>
</html>
