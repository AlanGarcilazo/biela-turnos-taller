<?php
defined('ABSPATH') || exit;

function biela_permission(WP_REST_Request $request) {
    if (!biela_uuid($request->get_header('X-Biela-Workspace'))) {
        return new WP_Error('biela_workspace', 'Abrí un taller de demostración válido.', ['status'=>401]);
    }
    return true;
}
function biela_routes(): void {
    $day = '(?P<day>[0-9]{4}-[0-9]{2}-[0-9]{2})';
    $id = '(?P<id>[1-9][0-9]{0,9})';
    $routes = [
        ['/estado','GET','health'], ['/iniciar','POST','open'], ['/agenda/'.$day,'GET','board'],
        ['/horarios/'.$day.'/(?P<service>[a-z]+)/(?P<mechanic>[0-9]+)/(?P<ignore>[0-9]+)','GET','availability'],
        ['/turnos','POST','create'], ['/turnos/'.$id,'GET','detail'], ['/turnos/'.$id,'POST','move'],
    ];
    foreach ($routes as [$path,$method,$action]) {
        register_rest_route('biela/v1',$path,[
            'methods'=>$method, 'permission_callback'=>$action==='health'?'__return_true':'biela_permission',
            'callback'=>static function (WP_REST_Request $r) use ($action) { return biela_dispatch($action,$r); },
        ]);
    }
}
function biela_dispatch(string $action, WP_REST_Request $r) {
    try {
        $store = new Biela_Agenda();
        $token = (string) $r->get_header('X-Biela-Workspace');
        $path = $r->get_url_params();
        $status = 200;
        if ($action === 'health') {
            global $wpdb;
            $table = $wpdb->prefix . 'biela_workshops';
            $wpdb->get_results("SELECT id FROM $table LIMIT 1");
            $ok = $wpdb->last_error === '';
            $result = ['service'=>'Biela', 'database'=>$ok?'ok':'unavailable'];
            $status = $ok ? 200 : 503;
        } elseif ($action === 'open') {
            $result = $store->open($token);
        } else {
            $ws = $store->workshop($token);
            switch ($action) {
                case 'board':
                    $result = $store->board($ws,$path['day']);
                    break;
                case 'availability':
                    $result = $store->availability($ws,$path['day'],$path['service'],(int)$path['mechanic'],(int)$path['ignore']);
                    break;
                case 'detail':
                    $result = $store->detail($ws,(int)$path['id']);
                    break;
                default:
                    $key = $r->get_header('Idempotency-Key');
                    $input = $r->get_json_params();
                    if (!biela_uuid($key) || !is_array($input)) {
                        throw new Biela_Error('La solicitud de guardado no es válida.',422);
                    }
                    $result = $store->write($ws,(int)($path['id']??0),$input,$key);
                    $status = $action === 'create' ? 201 : 200;
            }
        }
        $response = new WP_REST_Response($result,$status);
        $response->header('Cache-Control','private, no-store');
        $response->header('Vary','X-Biela-Workspace');
        return $response;
    } catch (Biela_Error $error) {
        return new WP_Error('biela_error',$error->getMessage(),['status'=>$error->getCode()]);
    } catch (Throwable $error) {
        return new WP_Error('biela_error','El taller no pudo completar la operación. Volvé a intentar.',['status'=>503]);
    }
}
