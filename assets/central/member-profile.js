/* Optional self-reported profile. Never use user_metadata for roles or entitlements. */
(function () {
  const basicFields = ['name', 'birthdate', 'gender', 'company'];
  const extraFields = ['branch', 'job_title', 'work_region'];
  const fields = [...basicFields, ...extraFields];
  const labels = { name: '이름', gender: '성별', company: '소속 회사', branch: '지점', birthdate: '생년월일', job_title: '직책', work_region: '활동지역 (시·도)' };
  const version = '2026-11-28-2';
  function mount(host, prefix) {
    const input = key => `<label for="${prefix}-${key}">${labels[key]} (선택)</label>` + (key === 'gender'
        ? `<select id="${prefix}-${key}"><option value="">선택 안 함</option><option value="female">여성</option><option value="male">남성</option><option value="other">기타</option></select>`
        : `<input id="${prefix}-${key}" type="${key === 'birthdate' ? 'date' : 'text'}" ${key === 'birthdate' ? '' : 'maxlength="80"'} autocomplete="${{name:'name',company:'organization',birthdate:'bday',job_title:'organization-title'}[key] || 'off'}">`);
    host.innerHTML = `<fieldset class="profile-fields"><legend>회원 정보</legend>
      <p class="muted">회원 구분·상담 응대 시 참고할 정보입니다. 필요한 항목만 입력하세요. 입력하지 않아도 가입과 이용이 가능합니다.</p>
      <h3>기본정보</h3>${basicFields.map(input).join('')}
      <details class="profile-extra"><summary>추가정보 (선택)</summary>${extraFields.map(input).join('')}<p class="muted">활동지역은 시·도까지만 입력하세요. 상세 주소는 필요하지 않습니다.</p></details>
      <p class="muted">수집 항목: 입력한 이름·성별·소속 회사·지점·생년월일·직책·활동지역. 목적: 회원 구분 및 문의·상담 응대 시 참고. 보유기간: 선택정보 삭제·동의 철회 또는 회원탈퇴 처리 시까지. 동의를 거부해도 가입·이용에 불이익이 없습니다.</p>
      <label class="profile-consent"><input id="${prefix}-consent" type="checkbox">[선택] 입력한 회원 정보의 수집·이용에 동의합니다.</label>
      <p class="muted">로그인 후 내 계정에서 선택정보를 수정·삭제할 수 있습니다. 계정 탈퇴 및 기타 개인정보 요청: <a href="mailto:nasawon0@gmail.com">nasawon0@gmail.com</a></p>
    </fieldset>`;
    const el = key => document.getElementById(`${prefix}-${key}`);
    const today = new Date();
    el('birthdate').max = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
    function fill(profile) {
      fields.forEach(key => { el(key).value = typeof profile?.[key] === 'string' ? profile[key] : ''; });
      el('consent').checked = fields.some(key => Boolean(el(key).value));
    }
    return {
      fill,
      enabled(value) { host.querySelector('fieldset').disabled = !value; },
      read() {
        const profile = {};
        for (const key of fields) {
          const value = el(key).value.trim();
          if (value.length > 80) throw new Error('회원 정보는 항목당 80자 이내로 입력해 주세요.');
          if (value) profile[key] = value;
        }
        if (!Object.keys(profile).length) return null;
        if (!el('consent').checked) throw new Error('선택정보를 저장하려면 수집·이용에 동의하거나 입력한 선택정보를 비워 주세요.');
        if (profile.gender && !['female','male','other'].includes(profile.gender)) throw new Error('성별을 다시 선택해 주세요.');
        if (profile.birthdate) {
          const parsed = new Date(profile.birthdate + 'T00:00:00Z');
          if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.birthdate) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== profile.birthdate || profile.birthdate > el('birthdate').max) throw new Error('생년월일을 확인해 주세요.');
        }
        return profile;
      },
      metadata(profile) {
        // User-editable preference marker, NOT immutable consent evidence.
        return { moadoom_profile: profile, moadoom_profile_notice_version: profile ? version : null };
      }
    };
  }
  window.MoadoomMemberProfile = { mount };
})();
