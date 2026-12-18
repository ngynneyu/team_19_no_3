<?php
declare(strict_types=1);

// CLI only. The server copy uses the same connection settings, never a URL from the PR.
if (PHP_SAPI !== 'cli' || getenv('CRM_RUN_DB_TESTS') !== '1') {
    exit(1);
}
require getenv('T4_API_DIR') . '/app/common/db.php';
$pdo = db();
$expected = getenv('CRM_TEST_DB_MARKER');
$marker = $pdo->query("SELECT marker FROM crm_ci.test_db_marker WHERE id=1 AND DATABASE()='crm_ci'")->fetchColumn();
if (!$expected || !$marker || !hash_equals($expected, $marker)) {
    exit(1);
}
[$sql, $params] = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
echo json_encode($stmt->columnCount() ? $stmt->fetchAll() : (int)$pdo->lastInsertId(), JSON_THROW_ON_ERROR);
