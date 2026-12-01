/* Test checkout only. Live keys and remote approval endpoints are intentionally rejected. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.MOADOOM_BILLING || {};
  // Public review only opens the provider's test card form; handled separately.
  if (cfg.mode === 'review') return;
  const params = new URLSearchParams(location.search);
  const callback = {state: params.get('state'), authKey: params.get('authKey'), customerKey: params.get('customerKey'), code: params.get('code')};
  // Strip one-time keys before loading any third-party SDK or following links.
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  const allowed = cfg.mode === 'test' && location.hostname === '127.0.0.1' && cfg.apiBase === '/api/billing';
  let settings, busy = false;
  function message(text, error = false) { $('billingMessage').textContent = text; $('billingMessage').className = 'msg' + (error ? ' err' : ''); }
  async function api(route, data) {
    if (!allowed) throw new Error('현재는 주문 미리보기만 가능합니다.');
    const response = await fetch(cfg.apiBase + route, {method: data ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', headers: data ? {'Content-Type':'application/json'} : {}, body: data ? JSON.stringify(data) : undefined});
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || '테스트 요청에 실패했습니다. 상태를 확인해 주세요.');
    return result;
  }
  function resultView(result) {
    $('billingResult').hidden = false;
    $('resultOrder').textContent = result.orderId || '—';
    const paid = result.status === 'paid';
    $('resultTitle').textContent = paid ? '테스트 결제 승인 완료' : result.status === 'canceled' ? '테스트 결제 취소 완료' : '테스트 결과 확인 필요';
    $('resultText').textContent = paid ? '토스 테스트 승인 결과를 서버에서 확인했습니다. 실제 청구와 이용권 변경은 없습니다.' : result.status === 'canceled' ? '토스에서 테스트 결제의 전액 취소를 확인했습니다.' : '서버에서 승인 결과를 확정하지 못했습니다. 다시 결제하지 말고 테스트 내역을 확인해 주세요.';
    $('testRefund').hidden = !paid;
    if (result.cleanupPending) $('resultText').textContent += ' 테스트 카드 등록 해제 확인이 필요합니다.';
    $('resultTitle').focus();
  }
  let sdkPromise;
  function loadToss() {
    if (window.TossPayments) return Promise.resolve();
    sdkPromise ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://js.tosspayments.com/v2/standard';
      script.onload = resolve;
      script.onerror = () => { sdkPromise = null; reject(new Error('토스 테스트 창을 불러오지 못했습니다. 다시 시도하세요.')); };
      document.head.appendChild(script);
    });
    return sdkPromise;
  }
  $('billingForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!allowed || !settings || busy) return;
    if (!$('billingConsent').checked) { message('구독 조건과 테스트 안내를 확인하고 체크해 주세요.', true); $('billingConsent').focus(); return; }
    busy = true; $('billingSubmit').disabled = true; message('토스 테스트 카드 등록창을 여는 중입니다.');
    try {
      await loadToss();
      const order = await api('/start', {consentVersion:'preview-2026-11-28', consent:true});
      if (!/^test_ck_/.test(order.clientKey)) throw new Error('테스트용 클라이언트 키만 사용할 수 있습니다.');
      const successUrl = new URL('checkout.html', location.href); successUrl.searchParams.set('state', order.state);
      const failUrl = new URL(successUrl); failUrl.searchParams.set('failed', '1');
      await window.TossPayments(order.clientKey).payment({customerKey:order.customerKey}).requestBillingAuth({method:'CARD', successUrl:successUrl.href, failUrl:failUrl.href});
      message('테스트 카드 등록이 완료되면 결과 화면으로 이동합니다.');
    } catch (error) {
      message(error.code === 'USER_CANCEL' || error.code === 'PAY_PROCESS_CANCELED' ? '테스트 카드 등록을 취소했습니다. 결제되지 않았습니다.' : (error.message || '테스트 창을 열지 못했습니다.'), true);
    } finally { busy = false; $('billingSubmit').disabled = false; }
  });
  $('testRefund').addEventListener('click', async () => {
    $('testRefund').disabled = true; $('refundMessage').textContent = '테스트 취소 결과를 확인하는 중입니다.';
    try { resultView(await api('/cancel', {})); $('refundMessage').textContent = '테스트 결제를 전액 취소했습니다.'; }
    catch (error) { $('refundMessage').textContent = error.message; }
    finally { $('testRefund').disabled = false; }
  });
  if (!allowed) { if (callback.authKey || callback.code) message('현재 결제 기능이 열리지 않았습니다. 이 주소만으로 결제가 완료되지 않습니다.', true); return; }
  (async () => {
    try {
      settings = await api('/config');
      if (settings.mode !== 'test' || !/^test_ck_/.test(settings.clientKey)) throw new Error('테스트 키가 연결되지 않았습니다. 실제 결제는 사용할 수 없습니다.');
      $('checkoutTitle').textContent = '구독 결제 테스트';
      $('billingNotice').replaceChildren();
      const strong = document.createElement('strong'); strong.textContent = '검수용 테스트 환경입니다';
      const p = document.createElement('p'); p.textContent = '테스트 카드 등록·5,990원 승인·전액 취소를 확인합니다. 실제 청구, 정기청구 예약, 회원 이용권 변경은 없습니다.';
      $('billingNotice').append(strong, p);
      $('testConsent').hidden = false; $('billingSubmit').textContent = '5,990원 테스트 결제';
      $('checkoutHelp').textContent = '이 검수는 테스트 서버가 실행되는 동안만 유지됩니다. 실제 회원정보와 연결하지 않습니다.';
      if (callback.authKey) {
        message('서버에서 테스트 승인 결과를 확인하고 있습니다.');
        resultView(await api('/complete', callback)); message('테스트 결과를 확인했습니다.');
      } else if (callback.code) {
        message('카드 등록이 완료되지 않았습니다. 다시 시도할 수 있습니다.', true);
      } else {
        const current = await api('/status');
        if (current.status !== 'none' && current.status !== 'started') resultView(current);
      }
      $('billingSubmit').disabled = false;
    } catch (error) { message(error.message, true); }
  })();
})();
