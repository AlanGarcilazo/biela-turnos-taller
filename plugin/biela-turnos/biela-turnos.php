<?php
/**
 * Plugin Name: Biela · Turnos de taller
 * Description: Reservas, agenda de mecánicos y reprogramaciones por la API REST.
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 8.1
 * Author: Alan Garcilazo
 */
defined('ABSPATH') || exit;

require_once __DIR__ . '/catalogo.php';
require_once __DIR__ . '/agenda.php';
require_once __DIR__ . '/rest.php';

register_activation_hook(__FILE__, 'biela_migrate');
add_action('plugins_loaded', static function () {
    if (get_option('biela_schema_version') !== '2') {
        biela_migrate();
    }
});
add_action('rest_api_init', 'biela_routes');

function biela_migrate(): void {
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $p = $wpdb->prefix . 'biela_';
    $options = 'ENGINE=InnoDB ' . $wpdb->get_charset_collate();
    dbDelta("CREATE TABLE {$p}workshops (
        id bigint unsigned NOT NULL AUTO_INCREMENT,
        token_hash char(64) NOT NULL,
        seeded tinyint unsigned NOT NULL DEFAULT 0,
        last_seen datetime NOT NULL,
        PRIMARY KEY  (id),
        UNIQUE KEY token_hash (token_hash),
        KEY last_seen (last_seen)
    ) $options;");
    dbDelta("CREATE TABLE {$p}bookings (
        id bigint unsigned NOT NULL AUTO_INCREMENT,
        workshop_id bigint unsigned NOT NULL,
        service varchar(24) NOT NULL,
        customer varchar(80) NOT NULL,
        vehicle varchar(80) NOT NULL,
        day date NOT NULL,
        minute smallint unsigned NOT NULL,
        duration smallint unsigned NOT NULL,
        mechanic smallint unsigned NOT NULL,
        assigned tinyint unsigned NOT NULL DEFAULT 1,
        version int unsigned NOT NULL DEFAULT 1,
        PRIMARY KEY  (id),
        KEY calendar (workshop_id,day,minute)
    ) $options;");
    dbDelta("CREATE TABLE {$p}slots (
        workshop_id bigint unsigned NOT NULL,
        mechanic smallint unsigned NOT NULL,
        day date NOT NULL,
        minute smallint unsigned NOT NULL,
        booking_id bigint unsigned NOT NULL,
        PRIMARY KEY  (workshop_id,mechanic,day,minute),
        KEY booking_id (booking_id)
    ) $options;");
    dbDelta("CREATE TABLE {$p}events (
        id bigint unsigned NOT NULL AUTO_INCREMENT,
        booking_id bigint unsigned NOT NULL,
        workshop_id bigint unsigned NOT NULL,
        action varchar(24) NOT NULL,
        day date NOT NULL,
        minute smallint unsigned NOT NULL,
        mechanic smallint unsigned NOT NULL,
        created_utc datetime NOT NULL,
        PRIMARY KEY  (id),
        KEY booking_history (workshop_id,booking_id,id)
    ) $options;");
    dbDelta("CREATE TABLE {$p}operations (
        workshop_id bigint unsigned NOT NULL,
        operation_key char(36) NOT NULL,
        fingerprint char(64) NOT NULL,
        booking_id bigint unsigned NOT NULL,
        PRIMARY KEY  (workshop_id,operation_key)
    ) $options;");
    foreach (['workshops','bookings','slots','events','operations'] as $suffix) {
        $table = $p . $suffix;
        if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($table))) !== $table) {
            throw new RuntimeException('No se pudo preparar el esquema de Biela.');
        }
    }
    update_option('biela_schema_version', '2', false);
}
