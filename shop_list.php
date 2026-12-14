
<?php
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . '/db_connect.php';

// 店舗情報を取得
$sql = "SELECT id, name, kind, address
        FROM shop
        ORDER BY id";

$stmt = sqlsrv_query($conn, $sql);

if ($stmt === false) {
    echo json_encode([
        "success" => false,
        "message" => "店舗情報の取得に失敗しました。"
    ], JSON_UNESCAPED_UNICODE);

    sqlsrv_close($conn);
    exit;
}

// 店舗情報を配列に入れる
$shops = [];

while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
    $shops[] = [
        "id" => $row["id"],
        "name" => $row["name"],
        "kind" => $row["kind"],
        "address" => $row["address"]
    ];
}

// JSON形式で返す
echo json_encode([
    "success" => true,
    "shops" => $shops
], JSON_UNESCAPED_UNICODE);

sqlsrv_free_stmt($stmt);
sqlsrv_close($conn);
?>
