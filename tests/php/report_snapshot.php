<?php
declare(strict_types=1);

// Read-only CLI probe. The runner supplies its private db.php via auto_prepend_file.
if (PHP_SAPI !== 'cli' || !function_exists('db') || $argc !== 4) {
    exit(1);
}
require_once getcwd() . '/app/controller/report.php';

final class SnapshotStatement extends PDOStatement
{
    private static bool $first = true;

    protected function __construct()
    {
    }

    public function execute(?array $params = null): bool
    {
        $ok = parent::execute($params);
        if (self::$first) {
            self::$first = false;
            fwrite(STDOUT, "snapshot\n");
            if (trim((string) fgets(STDIN)) !== 'resume') {
                throw new RuntimeException('Interrupted snapshot test');
            }
        }
        return $ok;
    }
}

$pdo = db();
[$dir, $name, $fk] = $pdo->query('SELECT @@datadir, DATABASE(), @@foreign_key_checks')->fetch(PDO::FETCH_NUM);
if ($name !== 'test47' || (int) $fk !== 1 || !realpath($argv[1]) || realpath($dir) !== realpath($argv[1])) {
    throw new RuntimeException('Wrong test database');
}
$pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED');
$pdo->setAttribute(PDO::ATTR_STATEMENT_CLASS, [SnapshotStatement::class]);
$period = report_period(['from' => $argv[2], 'to' => $argv[3]], new DateTimeImmutable());
echo json_encode((new ReportModel($pdo))->forUser(1, $period), JSON_THROW_ON_ERROR);
