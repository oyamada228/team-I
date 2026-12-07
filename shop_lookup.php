
<?php
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/db_connect.php";

// QRコードから受け取ったトークン
$token = $_GET["token"] ?? "";

if ($token === "") {
    echo json_encode(["success" => false]);
    sqlsrv_close($conn);
    exit;
}

// トークンから店舗を検索
$sql = "SELECT id, name
        FROM shop
        WHERE qr_token = ?";

$stmt = sqlsrv_query($conn, $sql, [$token]);

if ($stmt === false) {
    echo json_encode(["success" => false]);
    sqlsrv_close($conn);
    exit;
}

$shop = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC);

if ($shop) {
    echo json_encode([
        "success" => true,
        "shop_id" => $shop["id"],
        "shop_name" => $shop["name"]
    ], JSON_UNESCAPED_UNICODE);
} else {
    echo json_encode(["success" => false]);
}

sqlsrv_free_stmt($stmt);
sqlsrv_close($conn);
