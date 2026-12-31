<?php
/**
 * Plugin Name: Stolpersteine Gouda Kaart
 * Description: Kaart en adressenlijst voor de Stolpersteine in Gouda. Gebruik [stolpersteine_gouda].
 * Version: 1.7.6
 * License: GPL-2.0-or-later
 */
if (!defined('ABSPATH')) { exit; }
function gm_stolpersteine_assets() {
    $base = plugin_dir_url(__FILE__);
    wp_enqueue_style('gm-leaflet', $base . 'vendor/leaflet/leaflet.css', array(), '1.9.4');
    wp_enqueue_style('gm-stolpersteine', $base . 'map.css', array('gm-leaflet'), '1.7.6');
    wp_enqueue_script('gm-leaflet', $base . 'vendor/leaflet/leaflet.js', array(), '1.9.4', true);
    wp_enqueue_script('gm-stolpersteine', $base . 'map.js', array('gm-leaflet'), '1.7.6', true);
}
function gm_stolpersteine_page_assets() {
    global $post;
    if ($post && isset($post->post_content) && (has_shortcode($post->post_content, 'stolpersteine_gouda') || has_shortcode($post->post_content, 'stolpersteine_kaart') || has_shortcode($post->post_content, 'stolpersteine_lijst') || has_shortcode($post->post_content, 'stolperstein_zoeken'))) {
        gm_stolpersteine_assets();
    }
}
add_action('wp_enqueue_scripts', 'gm_stolpersteine_page_assets');
function gm_stolpersteine_read_json($filename) {
    $base = plugin_dir_path(__FILE__);
    // Support both the flat plugin package and the earlier nested data layout.
    foreach (array($base . $filename, $base . 'stolpersteine-gouda/' . $filename) as $path) {
        $contents = @file_get_contents($path);
        $decoded = is_string($contents) ? json_decode($contents, true) : null;
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            return $decoded;
        }

        // Some hosts disable file_get_contents for plugin files while allowing
        // PHP to include files from the plugin directory. JSON is emitted as
        // plain text by PHP when included, so capture and decode that output.
        if (is_file($path) && is_readable($path)) {
            ob_start();
            @include $path;
            $included_contents = ob_get_clean();
            $decoded = json_decode($included_contents, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                return $decoded;
            }
        }
    }

    // Some hosts restrict local file access for plugins. In that case, try the
    // same file through the site's public plugin URL.
    $url = plugins_url($filename, __FILE__);
    $response = wp_remote_get($url, array('timeout' => 10, 'limit_response_size' => 2000000));
    if (is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200) {
        return null;
    }
    $decoded = json_decode(wp_remote_retrieve_body($response), true);
    return (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) ? $decoded : null;
}
function gm_stolpersteine_map() { return gm_stolpersteine_render('all'); }
function gm_stolpersteine_map_only() { return gm_stolpersteine_render('map'); }
function gm_stolpersteine_list_only() { return gm_stolpersteine_render('list'); }
function gm_stolpersteine_search() {
    gm_stolpersteine_assets();
    ob_start(); ?>
    <section class="gm-stolpersteine-search">
      <form class="gm-name-search" role="search">
        <label>Naam: <input type="search" name="naam" autocomplete="off" required></label>
        <button type="submit">Zoek</button>
        <button type="button" class="gm-search-next" hidden>Volgende</button>
      </form>
      <p class="gm-search-status" role="status" aria-live="polite"></p>
    </section>
    <?php return ob_get_clean();
}
function gm_stolpersteine_render($mode) {
    gm_stolpersteine_assets();
    $show_map = ($mode === 'all' || $mode === 'map');
    $show_list = ($mode === 'all' || $mode === 'list');
    $data = gm_stolpersteine_read_json('locations.geojson');
    $pending = gm_stolpersteine_read_json('pending.json');
    $features = (is_array($data) && isset($data['features']) && is_array($data['features'])) ? $data['features'] : null;
    if ($features === null) {
        $locations_url = esc_url(plugins_url('locations.geojson', __FILE__));
        $pending_url = esc_url(plugins_url('pending.json', __FILE__));
        $script_url = esc_url(plugins_url('locations-data.js', __FILE__));
        ob_start(); ?>
        <section class="gm-stolpersteine gm-<?php echo esc_attr($mode); ?>-only" data-display="<?php echo esc_attr($mode); ?>" data-locations-url="<?php echo esc_url(plugins_url('locations.geojson', __FILE__)); ?>" data-pending-url="<?php echo esc_url(plugins_url('pending.json', __FILE__)); ?>" data-locations-script-url="<?php echo esc_url(plugins_url('locations-data.js', __FILE__)); ?>">
          <?php if ($mode === 'all') : ?><p>Kies een punt op de kaart voor de namen en levensgegevens of kies een adres uit onderstaande lijst.</p><hr class="gm-intro-rule"><?php endif; ?>
          <?php if ($show_map) : ?><div class="gm-map" aria-label="Kaart met Stolpersteine in Gouda"></div><p class="gm-map-note" hidden>De kaart kon niet worden geladen.</p><?php endif; ?>
          <?php if ($mode !== 'map') : ?><p class="gm-data-error">De gegevens worden geladen…</p><?php endif; ?>
          <?php if ($show_list) : ?><?php if ($mode !== 'list') : ?><h2>Adressen op de kaart</h2><?php endif; ?><div class="gm-addresses"></div><?php endif; ?>
        </section>
        <?php return ob_get_clean();
    }
    if (!is_array($pending)) { $pending = array(); }
    ob_start();
    ?>
    <section class="gm-stolpersteine gm-<?php echo esc_attr($mode); ?>-only" data-display="<?php echo esc_attr($mode); ?>" data-locations-url="<?php echo esc_url(plugins_url('locations.geojson', __FILE__)); ?>" data-pending-url="<?php echo esc_url(plugins_url('pending.json', __FILE__)); ?>" data-locations-script-url="<?php echo esc_url(plugins_url('locations-data.js', __FILE__)); ?>">
    <?php if ($mode === 'all') : ?>
      <p>Kies een punt op de kaart voor de namen en levensgegevens of kies een adres uit onderstaande lijst.</p>
      <hr class="gm-intro-rule">
    <?php endif; ?>
    <?php if ($show_map) : ?>
      <div class="gm-map" aria-label="Kaart met Stolpersteine in Gouda"></div>
      <?php if ($mode !== 'map') : ?><p class="gm-map-note" hidden>De kaart kon niet worden geladen. Gebruik de adressenlijst hieronder.</p><?php endif; ?>
    <?php endif; ?>
    <?php if ($show_map) : ?>
      <script type="application/json" class="gm-map-data"><?php echo wp_json_encode($features, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?></script>
    <?php endif; ?>
    <?php if ($show_list) : ?>
      <?php if ($mode !== 'list') : ?><h2>Adressen op de kaart</h2><?php endif; ?>
      <div class="gm-addresses">
    <?php gm_stolpersteine_grouped_list($features, false); ?>
      </div>
      <?php if ($pending) : ?>
      <h2>Adressen waarvan de kaartpositie nog wordt gecontroleerd</h2>
      <div class="gm-addresses">
      <?php gm_stolpersteine_grouped_list($pending, true); ?>
      </div>
      <?php endif; ?>
    <?php endif; ?>
    </section>
    <?php
    return ob_get_clean();
}
function gm_stolpersteine_grouped_list($items, $pending) {
    $groups = array();
    foreach ($items as $index => $item) {
        $p = $pending ? $item : $item['properties'];
        $address = $pending ? $p['name'] : $p['name'];
        if (preg_match('/^(.*?)(?:\s+(\d+\s*[a-zA-Z]?(?:[-\/]\w+)?))(?:,\s*.*)?$/u', $address, $m)) {
            $street = trim($m[1]);
        } else {
            $street = $address;
        }
        $key = strtolower($street);
        if (!isset($groups[$key])) { $groups[$key] = array('street' => $street, 'items' => array()); }
        $address_key = strtolower(preg_replace('/\s+/', ' ', trim($address)));
        $existing = null;
        foreach ($groups[$key]['items'] as $item_key => $group_item) {
            if ($group_item['address_key'] === $address_key) { $existing = $item_key; break; }
        }
        if ($existing !== null) {
            $groups[$key]['items'][$existing]['data']['personen'] = array_merge(
                $groups[$key]['items'][$existing]['data']['personen'], $p['personen']
            );
        } else {
            $groups[$key]['items'][] = array('index' => $index, 'data' => $p, 'pending' => $pending, 'address_key' => $address_key);
        }
    }
    uasort($groups, function($a, $b) { return strnatcasecmp($a['street'], $b['street']); });
    foreach ($groups as $group) {
        usort($group['items'], function($a, $b) { return strnatcasecmp($a['data']['name'], $b['data']['name']); });
        if (count($group['items']) === 1) {
            $entry = $group['items'][0];
            $p = $entry['data'];
            echo '<details class="gm-single"><summary>' . esc_html($p['name']) . ' (' . count($p['personen']) . ')</summary>';
            if (!$entry['pending']) { echo '<button type="button" class="gm-show" data-index="' . (int)$entry['index'] . '">Toon op kaart</button>'; }
            gm_stolpersteine_people($p['personen'], isset($p['route']) ? $p['route'] : '');
            echo '</details>';
            continue;
        }
        echo '<details class="gm-street"><summary>' . esc_html($group['street']) . ' (' . count($group['items']) . ')</summary>';
        foreach ($group['items'] as $entry) {
            $p = $entry['data'];
            echo '<details class="gm-house"><summary>' . esc_html($entry['pending'] ? $p['name'] : $p['name']) . ' (' . count($p['personen']) . ')</summary>';
            if (!$entry['pending']) {
                echo '<button type="button" class="gm-show" data-index="' . (int)$entry['index'] . '">Toon op kaart</button>';
                if (strpos($p['status'], 'Voorlopig') === 0) { echo '<p>Voorlopige kaartpositie, nabij nummer 12.</p>'; }
                if (strpos($p['status'], 'Straatindicatie') !== false) { echo '<p>Kaartpunt bij benadering op straatniveau.</p>'; }
            }
            gm_stolpersteine_people($p['personen'], isset($p['route']) ? $p['route'] : '');
            echo '</details>';
        }
        echo '</details>';
    }
}
function gm_stolpersteine_people($people, $route) {
    echo '<ul class="gm-people">';
    foreach ($people as $p) {
        echo '<li><div class="gm-person-row"><strong>' . esc_html($p['naam']) . '</strong>';
        if (!empty($p['afbeelding'])) {
            echo '<a class="gm-person-photo" href="' . esc_url($p['afbeelding']) . '" target="_blank" rel="noopener" style="float: right; margin-left: 15px; margin-bottom: 10px;">';
            echo '<img src="' . esc_url($p['afbeelding']) . '" alt="' . esc_attr($p['afbeelding_alt']) . '" loading="lazy" style="float: right; margin-left: 15px; margin-bottom: 10px;">';
            echo '</a><a class="gm-image-source" href="' . esc_url($p['afbeeldingsbron']) . '" target="_blank" rel="noopener">Wikimedia Commons</a>';
        }
        echo '</div>';
        echo esc_html('Geboren ' . $p['geboortedatum'] . ' te ' . $p['geboren']) . '<br>';
        echo esc_html('Overleden ' . $p['overleden'] . ' te ' . $p['plaats_overlijden']);
        if (!empty($p['verhaal'])) { echo ' · <a href="' . esc_url($p['verhaal']) . '">Lees het verhaal</a>'; }
        echo '</li>';
    }
    echo '</ul>';
    if ($route) { echo '<p><a href="' . esc_url($route) . '">Bekijk de routepagina</a></p>'; }
}
add_shortcode('stolpersteine_gouda', 'gm_stolpersteine_map');
add_shortcode('stolpersteine_kaart', 'gm_stolpersteine_map_only');
add_shortcode('stolpersteine_lijst', 'gm_stolpersteine_list_only');
add_shortcode('stolperstein_zoeken', 'gm_stolpersteine_search');
