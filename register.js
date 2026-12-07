
document.getElementById("registerForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const account = document.getElementById("account").value;
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const errorMessage = document.getElementById("errorMessage");

    errorMessage.textContent = "";

    // パスワード確認
    if (password !== confirmPassword) {
        errorMessage.textContent = "パスワードが一致しません";
        return;
    }

    try {
        const response = await fetch("https://localhost:7028/api/Accounts/register",  {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                account: account,
                password: password
            })
        });

        const result = await response.json();

        if (response.ok) {
            alert("アカウントを作成しました！");
            window.location.href = "login.html";
        } else {
            errorMessage.textContent = result.message || "登録に失敗しました";
        }

    } catch (error) {
        errorMessage.textContent = "APIに接続できませんでした";
        console.error(error);
    }
});
