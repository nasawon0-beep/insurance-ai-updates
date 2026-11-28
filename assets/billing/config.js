// 공개사이트에서는 결제 기능을 열지 않는다. 검수 서버가 로컬에서만 이 설정을 대체한다.
window.MOADOOM_BILLING = Object.freeze({mode: "preview", apiBase: ""});
