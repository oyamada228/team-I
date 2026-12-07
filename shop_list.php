
<?php
// データベースに接続
require_once __DIR__ . '/db_connect.php';

// 店舗情報を取得するSQL
$sql = "SELECT id, name, kind, address
        FROM shop
        ORDER BY id";

// SQLを実行
$stmt = sqlsrv_query($conn, $sql);

if ($stmt === false) {
    die("店舗情報の取得に失敗しました。");
}
?>

<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <title>ともり 店舗一覧</title>
</head>
<body>

<h1>ともり 店舗一覧</h1>

<?php
// 取得した店舗情報を1件ずつ表示
while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
    echo "<h2>" . htmlspecialchars($row['name'], ENT_QUOTES, 'UTF-8') . "</h2>";
    echo "<p>種類：" . htmlspecialchars($row['kind'], ENT_QUOTES, 'UTF-8') . "</p>";
    echo "<p>住所：" . htmlspecialchars($row['address'], ENT_QUOTES, 'UTF-8') . "</p>";
    echo "<hr>";
}

// SQLの結果を解放
sqlsrv_free_stmt($stmt);

// データベース接続を終了
sqlsrv_close($conn);
?>

</body>
</html>
