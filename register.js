
const API_URL = "https://localhost:7028/api/Accounts";

let isEmailVerified = false;

// メール認証コードを送信
document.getElementById("sendCodeButton").addEventListener("click", async function () {
    const email = document.getElementById("email").value.trim();
    const verificationMessage = document.getElementById("verificationMessage");

    verificationMessage.textContent = "";
    isEmailVerified = false;

    if (!email) {
        verificationMessage.textContent = "メールアドレスを入力してください";
        return;
    }

    try {
        const response = await fetch(`${API_URL}/send-code`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: email })
        });

        const data = await response.json();

        if (response.ok) {
            verificationMessage.textContent = "認証コードを送信しました";
        } else {
            verificationMessage.textContent = data.message || "送信に失敗しました";
        }

    } catch (error) {
        console.error("メール送信エラー:", error);
        verificationMessage.textContent = "サーバーに接続できませんでした";
    }
});


// 認証コードを確認
document.getElementById("verifyCodeButton").addEventListener("click", async function () {
    const email = document.getElementById("email").value.trim();
    const code = document.getElementById("verificationCode").value.trim();
    const verificationMessage = document.getElementById("verificationMessage");

    verificationMessage.textContent = "";
    isEmailVerified = false;

    if (!email || !code) {
        verificationMessage.textContent = "メールアドレスと認証コードを入力してください";
        return;
    }

    try {
        const response = await fetch(`${API_URL}/verify-code`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                code: code
            })
        });

        const data = await response.json();

        if (response.ok) {
            isEmailVerified = true;
            verificationMessage.textContent = "メール認証が完了しました！";
        } else {
            verificationMessage.textContent = data.message || "認証に失敗しました";
        }

    } catch (error) {
        console.error("認証エラー:", error);
        verificationMessage.textContent = "サーバーに接続できませんでした";
    }
});


// アカウント登録
document.getElementById("registerForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const email = document.getElementById("email").value.trim();
    const account = document.getElementById("account").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const errorMessage = document.getElementById("errorMessage");

    errorMessage.textContent = "";

    if (!isEmailVerified) {
        errorMessage.textContent = "先にメール認証を完了してください";
        return;
    }

    if (password !== confirmPassword) {
        errorMessage.textContent = "パスワードが一致しません";
        return;
    }

    if (password.length < 8 ||
        !/[a-zA-Z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/^[a-zA-Z0-9]+$/.test(password)) {
        errorMessage.textContent = "パスワードは英数字を含む8文字以上で入力してください";
        return;
    }

    try {
        const response = await fetch(`${API_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                account: account,
                password: password
            })
        });

        const data = await response.json();

        if (response.ok) {
            alert("アカウントを作成しました！");
            window.location.href = "login.html";
        } else {
            errorMessage.textContent = data.message || "登録に失敗しました";
        }

    } catch (error) {
        console.error("登録エラー:", error);
        errorMessage.textContent = "サーバーに接続できませんでした";
    }
});
