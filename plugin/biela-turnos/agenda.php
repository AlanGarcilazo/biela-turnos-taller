<?php
defined('ABSPATH') || exit;

final class Biela_Agenda {
    private $db;
    private string $p;

    public function __construct() {
        global $wpdb;
        $this->db = $wpdb;
        $this->p = $wpdb->prefix . 'biela_';
    }
    private function checked($value) {
        if ($value === false || $this->db->last_error !== '') {
            throw new Biela_Error('No se pudo completar la operación en la base. Volvé a intentar.',503);
        }
        return $value;
    }
    private function rows(string $sql): array {
        return $this->checked($this->db->get_results($sql,ARRAY_A)) ?? [];
    }
    private function transaction(callable $task) {
        $this->checked($this->db->query('START TRANSACTION'));
        try {
            $result = $task();
            $this->checked($this->db->query('COMMIT'));
            return $result;
        } catch (Throwable $e) {
            $this->db->query('ROLLBACK');
            throw $e;
        }
    }
    public function open(string $token): array {
        $hash = hash('sha256',$token);
        $this->transaction(function () use ($hash) {
            $t = $this->p . 'workshops';
            $this->checked($this->db->query($this->db->prepare(
                "INSERT INTO $t (token_hash,last_seen) VALUES (%s,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE last_seen=UTC_TIMESTAMP()", $hash
            )));
            $r = $this->rows($this->db->prepare("SELECT id,seeded FROM $t WHERE token_hash=%s FOR UPDATE",$hash))[0];
            if (!(int)$r['seeded']) {
                $this->seed((int)$r['id']);
                $this->checked($this->db->update($t,['seeded'=>1],['id'=>(int)$r['id']]));
            }
        });
        return biela_info();
    }
    public function workshop(string $token): int {
        $t = $this->p . 'workshops';
        $id = $this->checked($this->db->get_var($this->db->prepare("SELECT id FROM $t WHERE token_hash=%s",hash('sha256',$token))));
        if (!$id) throw new Biela_Error('Abrí primero el taller de demostración.',401);
        return (int)$id;
    }
    private function seed(int $ws): void {
        $first = biela_next_workday(biela_now());
        $day = $first->format('Y-m-d');
        $next = biela_next_workday($first)->format('Y-m-d');
        $sample = [
            [$day,540,'aceite',1,'Sofía Vega','Fiat Cronos',true],
            [$day,600,'diagnostico',3,'Julián Torres','Volkswagen Golf',true],
            [$day,690,'frenos',2,'Martina Paz','Renault Sandero',false],
            [$day,810,'alineacion',2,'Lucas Molina','Peugeot 208',true],
            [$next,570,'aceite',3,'Paula Ortiz','Toyota Etios',true],
            [$next,720,'diagnostico',1,'Tomás Ruiz','Ford Focus',true],
        ];
        foreach ($sample as [$date,$minute,$service,$mechanic,$customer,$vehicle,$assigned]) {
            $this->insert_booking($ws,$service,$date,$minute,$mechanic,$customer,$vehicle,$assigned);
        }
    }
    private function format(array $r): array {
        foreach (['id','minute','duration','mechanic','version'] as $k) $r[$k] = (int)$r[$k];
        $r['assigned'] = (bool)(int)$r['assigned'];
        $r['code'] = 'BT-' . str_pad((string)$r['id'],4,'0',STR_PAD_LEFT);
        return $r;
    }
    public function board(int $ws,string $day): array {
        biela_day($day);
        $t = $this->p . 'bookings';
        $rows = $this->rows($this->db->prepare(
            "SELECT id,service,customer,vehicle,day,minute,duration,mechanic,assigned,version FROM $t
            WHERE workshop_id=%d AND day=%s ORDER BY minute,mechanic,id",$ws,$day
        ));
        return ['day'=>$day,'bookings'=>array_map([$this,'format'],$rows)];
    }
    private function booking(int $ws,int $id): array {
        $t = $this->p . 'bookings';
        $r = $this->rows($this->db->prepare("SELECT id,service,customer,vehicle,day,minute,duration,mechanic,assigned,version FROM $t WHERE workshop_id=%d AND id=%d",$ws,$id));
        if (!$r) throw new Biela_Error('El turno no está en este taller.',404);
        return $this->format($r[0]);
    }
    public function detail(int $ws,int $id): array {
        $booking = $this->booking($ws,$id);
        $t = $this->p . 'events';
        $history = $this->rows($this->db->prepare("SELECT action,day,minute,mechanic,created_utc FROM $t WHERE workshop_id=%d AND booking_id=%d ORDER BY id DESC",$ws,$id));
        foreach ($history as &$event) {
            $event['mechanic'] = (int)$event['mechanic'];
            $event['minute'] = (int)$event['minute'];
            $event['created_utc'] = str_replace(' ','T',$event['created_utc']) . 'Z';
        }
        $booking['history'] = $history;
        return $booking;
    }
    private function busy(int $ws,string $day,int $ignore): array {
        $t = $this->p . 'slots';
        $rows = $this->rows($this->db->prepare("SELECT mechanic,minute FROM $t WHERE workshop_id=%d AND day=%s AND booking_id<>%d",$ws,$day,$ignore));
        $busy = [];
        foreach ($rows as $r) $busy[(int)$r['mechanic']][(int)$r['minute']] = true;
        return $busy;
    }
    private function free(array $busy,int $mechanic,int $minute,int $duration): bool {
        for ($tick=$minute; $tick < $minute+$duration; $tick+=30) {
            if (isset($busy[$mechanic][$tick])) return false;
        }
        return true;
    }
    public function availability(int $ws,string $day,string $service,int $mechanic,int $ignore): array {
        biela_bookable_day($day);
        $duration = biela_service($service)['duration'];
        $ids = biela_candidates($service,$mechanic);
        if ($ignore) $this->booking($ws,$ignore);
        $busy = $this->busy($ws,$day,$ignore);
        $times = [];
        for ($minute=540; $minute+$duration <= 1020; $minute+=30) {
            $open = [];
            if (biela_valid_start($day,$minute,$duration)) {
                foreach ($ids as $id) {
                    if ($this->free($busy,$id,$minute,$duration)) $open[] = $id;
                }
            }
            $times[] = ['minute'=>$minute, 'mechanics'=>$open];
        }
        return ['day'=>$day, 'times'=>$times];
    }
    private function choose(int $ws,string $day,int $minute,string $service,int $mechanic,int $ignore): int {
        biela_bookable_day($day);
        $duration = biela_service($service)['duration'];
        if (!biela_valid_start($day,$minute,$duration)) {
            throw new Biela_Error('El turno debe empezar en un horario disponible y terminar antes del cierre.',422);
        }
        $busy = $this->busy($ws,$day,$ignore);
        foreach (biela_candidates($service,$mechanic) as $id) {
            if ($this->free($busy,$id,$minute,$duration)) return $id;
        }
        throw new Biela_Error('Ese horario ya está ocupado. Elegí otro horario o mecánico.',409);
    }
    private function claim(int $ws,int $id,string $day,int $minute,int $duration,int $mechanic): void {
        for ($tick=$minute; $tick < $minute+$duration; $tick+=30) {
            $this->checked($this->db->insert($this->p.'slots',[
                'workshop_id'=>$ws, 'mechanic'=>$mechanic, 'day'=>$day, 'minute'=>$tick, 'booking_id'=>$id,
            ]));
        }
    }
    private function event(int $ws,int $id,string $action,string $day,int $minute,int $mechanic): void {
        $this->checked($this->db->insert($this->p.'events',[
            'workshop_id'=>$ws, 'booking_id'=>$id, 'action'=>$action, 'day'=>$day, 'minute'=>$minute,
            'mechanic'=>$mechanic, 'created_utc'=>gmdate('Y-m-d H:i:s'),
        ]));
    }
    private function insert_booking(int $ws,string $service,string $day,int $minute,int $mechanic,string $customer,string $vehicle,bool $assigned): int {
        $duration = biela_service($service)['duration'];
        $this->checked($this->db->insert($this->p.'bookings',[
            'workshop_id'=>$ws, 'service'=>$service, 'day'=>$day, 'minute'=>$minute, 'duration'=>$duration,
            'mechanic'=>$mechanic, 'assigned'=>$assigned ? 1 : 0, 'customer'=>$customer, 'vehicle'=>$vehicle,
        ]));
        $id = (int)$this->db->insert_id;
        $this->claim($ws,$id,$day,$minute,$duration,$mechanic);
        $this->event($ws,$id,'reservado',$day,$minute,$assigned ? $mechanic : 0);
        return $id;
    }
    private function move(int $ws,int $id,string $day,int $minute,int $requested,int $version): void {
        $old = $this->booking($ws,$id);
        if ($old['version'] !== $version) {
            throw new Biela_Error('El turno cambió desde que lo abriste. Volvé a abrir su detalle.',409);
        }
        if (!$requested) throw new Biela_Error('Elegí el mecánico que va a atender este turno.',422);
        $mechanic = $this->choose($ws,$day,$minute,$old['service'],$requested,$id);
        $changed_time = $old['day']!==$day || $old['minute']!==$minute;
        if ($old['assigned'] && !$changed_time && $old['mechanic']===$mechanic) throw new Biela_Error('Elegí otro horario o mecánico.',422);
        $this->checked($this->db->delete($this->p.'slots',['workshop_id'=>$ws,'booking_id'=>$id]));
        $this->claim($ws,$id,$day,$minute,$old['duration'],$mechanic);
        $this->checked($this->db->update($this->p.'bookings',[
            'day'=>$day,'minute'=>$minute,'mechanic'=>$mechanic,'assigned'=>1,'version'=>$version+1,
        ],['workshop_id'=>$ws,'id'=>$id]));
        if (!$old['assigned']) $this->event($ws,$id,'asignado',$day,$minute,$mechanic);
        if ($changed_time || $old['assigned']) {
            $this->event($ws,$id,$changed_time?'reprogramado':'reasignado',$day,$minute,$mechanic);
        }
    }
    public function write(int $ws,int $id,array $input,string $key): array {
        $day = biela_string($input,'day');
        $minute = biela_int($input,'minute');
        $requested = biela_int($input,'mechanic');
        $data = $id ? ['version'=>biela_int($input,'version',1)] : [
            'service'=>biela_service(biela_string($input,'service'))['id'],
            'customer'=>biela_text($input,'customer','el nombre'),'vehicle'=>biela_text($input,'vehicle','el vehículo'),
        ];
        $fingerprint = hash('sha256',wp_json_encode([$id,$day,$minute,$requested,$data]));
        return $this->transaction(function () use ($ws,$id,$day,$minute,$requested,$data,$key,$fingerprint) {
            $workshops = $this->p.'workshops';
            $operations = $this->p.'operations';
            // Serializa únicamente las escrituras de este taller, antes de leer la disponibilidad.
            $this->rows($this->db->prepare("SELECT id FROM $workshops WHERE id=%d FOR UPDATE",$ws));
            $prior = $this->rows($this->db->prepare("SELECT fingerprint,booking_id FROM $operations WHERE workshop_id=%d AND operation_key=%s",$ws,$key));
            if ($prior) {
                if (!hash_equals($prior[0]['fingerprint'],$fingerprint)) {
                    throw new Biela_Error('La operación ya se usó con otros datos.',409);
                }
                return $this->detail($ws,(int)$prior[0]['booking_id']);
            }
            if ($id) {
                $this->move($ws,$id,$day,$minute,$requested,$data['version']);
                $booking = $id;
            } else {
                $mechanic = $this->choose($ws,$day,$minute,$data['service'],$requested,0);
                $booking = $this->insert_booking($ws,$data['service'],$day,$minute,$mechanic,$data['customer'],$data['vehicle'],$requested !== 0);
            }
            $this->checked($this->db->insert($operations,['workshop_id'=>$ws,'operation_key'=>$key,'fingerprint'=>$fingerprint,'booking_id'=>$booking]));
            return $this->detail($ws,$booking);
        });
    }
}
