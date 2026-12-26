<?php
/**
 * Football Galaxy proxy configuration for Hostinger. Optional: the proxy works
 * without this file, and no data source needs a key.
 *
 * Copy to the home directory of the hosting account, NEXT TO public_html
 * (not inside it), as `football-galaxy-config.php`:
 *
 *   /home/<user>/football-galaxy-config.php   ← this file
 *   /home/<user>/public_html/api/live.php      ← the proxy
 *
 * Environment variables with the same names take precedence.
 */
return [
    // Only needed when another origin (e.g. a staging domain) calls the proxy.
    // Same-origin requests from the app itself always pass.
    'ALLOWED_ORIGINS' => '',

    // Optional: cache/rate-limit directory, ideally outside public_html.
    // Default: public_html/api/cache (denied by api/.htaccess).
    'FG_PROXY_DATA_DIR' => '',
];
