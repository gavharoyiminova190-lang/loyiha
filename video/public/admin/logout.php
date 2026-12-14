<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\Auth;

$auth = require_admin();
require_post_csrf();
$auth->logout();
redirect('login.php');
