<?php
defined('ABSPATH') || exit;

final class Biela_Error extends RuntimeException {}

function biela_services(): array {
    return [
        'aceite' => ['id'=>'aceite', 'name'=>'Aceite y filtros', 'duration'=>30],
        'frenos' => ['id'=>'frenos', 'name'=>'Revisión de frenos', 'duration'=>60],
        'diagnostico' => ['id'=>'diagnostico', 'name'=>'Diagnóstico electrónico', 'duration'=>90],
        'alineacion' => ['id'=>'alineacion', 'name'=>'Alineación y balanceo', 'duration'=>60],
    ];
}
function biela_mechanics(): array {
    return [
        1 => ['id'=>1, 'name'=>'Julia Acosta', 'initials'=>'JA', 'role'=>'Mecánica general', 'services'=>['aceite','frenos','diagnostico']],
        2 => ['id'=>2, 'name'=>'Nicolás Ríos', 'initials'=>'NR', 'role'=>'Tren delantero', 'services'=>['aceite','frenos','alineacion']],
        3 => ['id'=>3, 'name'=>'Lara Suárez', 'initials'=>'LS', 'role'=>'Diagnóstico y electrónica', 'services'=>['aceite','diagnostico']],
    ];
}
function biela_now(): DateTimeImmutable {
    return new DateTimeImmutable('now', new DateTimeZone('America/Argentina/Buenos_Aires'));
}
function biela_day(string $day): DateTimeImmutable {
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $day, biela_now()->getTimezone());
    if (!$date || $date->format('Y-m-d') !== $day) {
        throw new Biela_Error('Elegí una fecha válida.', 422);
    }
    return $date;
}
function biela_next_workday(DateTimeImmutable $date): DateTimeImmutable {
    do {
        $date = $date->modify('+1 day');
    } while ((int) $date->format('N') > 5);
    return $date;
}
function biela_info(): array {
    $today = biela_now();
    return [
        'today'=>$today->format('Y-m-d'), 'suggested'=>biela_next_workday($today)->format('Y-m-d'),
        'limit'=>$today->modify('+45 days')->format('Y-m-d'), 'opens'=>540, 'closes'=>1020, 'step'=>30,
        'services'=>array_values(biela_services()), 'mechanics'=>array_values(biela_mechanics()),
    ];
}
function biela_service(string $id): array {
    $all = biela_services();
    if (!isset($all[$id])) {
        throw new Biela_Error('Elegí un servicio del catálogo.', 422);
    }
    return $all[$id];
}
function biela_candidates(string $service, int $mechanic): array {
    biela_service($service);
    $ids = [];
    foreach (biela_mechanics() as $id=>$member) {
        if ((!$mechanic || $id === $mechanic) && in_array($service, $member['services'], true)) {
            $ids[] = $id;
        }
    }
    if (!$ids) {
        throw new Biela_Error('Ese mecánico no realiza el servicio elegido.', 422);
    }
    return $ids;
}
function biela_bookable_day(string $day): void {
    $date = biela_day($day);
    $now = biela_now();
    if ((int) $date->format('N') > 5 || $day < $now->format('Y-m-d') || $day > $now->modify('+45 days')->format('Y-m-d')) {
        throw new Biela_Error('Elegí un día hábil dentro de los próximos 45 días.', 422);
    }
}
function biela_valid_start(string $day, int $minute, int $duration): bool {
    $now = biela_now();
    $current = (int) $now->format('G') * 60 + (int) $now->format('i');
    return $minute >= 540 && $minute % 30 === 0 && $minute + $duration <= 1020
        && ($day !== $now->format('Y-m-d') || $minute > $current);
}
function biela_string(array $input, string $field): string {
    if (!isset($input[$field]) || !is_string($input[$field])) {
        throw new Biela_Error('Completá los datos del turno.', 422);
    }
    return $input[$field];
}
function biela_text(array $input, string $field, string $label): string {
    $value = trim(sanitize_text_field(biela_string($input, $field)));
    $length = function_exists('mb_strlen') ? mb_strlen($value,'UTF-8') : preg_match_all('/./us',$value);
    if ($length < 2 || $length > 80) {
        throw new Biela_Error('Ingresá entre 2 y 80 caracteres para ' . $label . '.', 422);
    }
    return $value;
}
function biela_int(array $input, string $field, int $min = 0): int {
    $value = $input[$field] ?? null;
    if (!is_int($value) || $value < $min || $value > 1000000000) {
        throw new Biela_Error('Los datos del horario no son válidos.', 422);
    }
    return $value;
}
function biela_uuid($value): bool {
    return is_string($value) && preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/D', $value) === 1;
}
