/* Member-provided profile data is never an authority for access or billing. */
(function () {
  const basicFields = ['name', 'birthdate', 'gender', 'company'];
  const extraFields = ['branch', 'job_title', 'work_region'];
  const fields = [...basicFields, ...extraFields];
  const labels = { name: '이름', gender: '성별', company: '소속 회사', branch: '지점', birthdate: '생년월일', job_title: '직책', work_region: '활동지역 (시·도)' };
  const version = '2026-12-03-profile';
  function mount(host, prefix, requiredBasic) {
    const signup = prefix === 'signup';
    function input(key) {
      const required = requiredBasic && basicFields.includes(key);
      const id = prefix + '-' + key;
      const attrs = 'id="' + id + '"' + (required ? ' required' : '');
      const label = '<label for="' + id + '">' + labels[key] + (required ? ' (필수)' : ' (선택)') + '</label>';
      if (key === 'gender') return label + '<select ' + attrs + '><option value="">' + (required ? '성별을 선택하세요' : '선택 안 함') + '</option><option value="female">여성</option><option value="male">남성</option><option value="other">기타</option></select>';
      const type = key === 'birthdate' ? 'date' : 'text';
      const autocomplete = { name: 'name', company: 'organization', birthdate: 'bday', job_title: 'organization-title' }[key] || 'off';
      return label + '<input ' + attrs + ' type="' + type + '" maxlength="80" autocomplete="' + autocomplete + '">';
    }
    const basicNotice = requiredBasic
      ? '<p class="muted">회원 식별·관리와 문의 응대를 위해 이름, 생년월일, 성별, 소속 회사를 회원탈퇴 처리 시까지 보관합니다.</p>'
      : '<p class="muted">기존 계정의 회원정보는 선택사항입니다. 입력한 정보는 회원 구분과 문의 응대를 위해 선택정보 삭제·동의 철회 또는 회원탈퇴 처리 시까지 보관합니다.</p>';
    const basicConsent = signup ? '<label class="profile-consent"><input id="' + prefix + '-basic-consent" type="checkbox" required> [필수] 기본정보 수집·이용에 동의합니다. 동의해야 가입할 수 있습니다.</label>' : '';
    const extraNotice = requiredBasic ? '<p class="muted">지점·직책·활동지역은 문의 응대에 참고하며, 삭제·동의 철회 또는 회원탈퇴 처리 시까지 보관합니다. 비워 두어도 가입하고 이용할 수 있습니다.</p>' : '';
    const optionalConsent = '<label class="profile-consent"><input id="' + prefix + '-consent" type="checkbox"> [선택] 입력한 ' + (requiredBasic ? '추가정보' : '회원정보') + '의 수집·이용에 동의합니다.</label>';
    host.innerHTML = '<fieldset class="profile-fields"><legend>회원 정보</legend><h3>기본정보</h3>' +
      basicNotice + basicFields.map(input).join('') + basicConsent +
      '<details class="profile-extra"><summary>추가정보 (선택)</summary>' + extraNotice + extraFields.map(input).join('') +
      (requiredBasic ? optionalConsent : '') + '</details>' + (requiredBasic ? '' : optionalConsent) + '</fieldset>';
    const el = key => document.getElementById(prefix + '-' + key);
    const today = new Date();
    el('birthdate').max = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
    const optionalFields = requiredBasic ? extraFields : fields;
    let saved = {};
    function fill(profile) {
      saved = profile || {};
      fields.forEach(key => { el(key).value = typeof saved[key] === 'string' ? saved[key] : ''; });
      el('consent').checked = optionalFields.some(key => Boolean(el(key).value));
      if (signup) el('basic-consent').checked = false;
    }
    return {
      fill,
      requiredBasic,
      enabled(value) { host.querySelector('fieldset').disabled = !value; },
      withoutOptional() {
        if (!requiredBasic) return null;
        return Object.fromEntries(basicFields.filter(key => saved[key]).map(key => [key, saved[key]]));
      },
      read() {
        const profile = {};
        for (const key of fields) {
          const value = el(key).value.trim();
          if (!value && requiredBasic && basicFields.includes(key)) throw new Error(labels[key] + ' 항목을 입력해 주세요.');
          if (value.length > 80) throw new Error('회원 정보는 항목당 80자 이내로 입력해 주세요.');
          if (value) profile[key] = value;
        }
        if (signup && !el('basic-consent').checked) throw new Error('기본정보 수집·이용에 동의해 주세요.');
        if (optionalFields.some(key => profile[key]) && !el('consent').checked) {
          if (requiredBasic) host.querySelector('details').open = true;
          throw new Error('선택정보를 저장하려면 수집·이용에 동의하거나 입력한 선택정보를 비워 주세요.');
        }
        if (profile.gender && !['female','male','other'].includes(profile.gender)) throw new Error('성별을 다시 선택해 주세요.');
        if (profile.birthdate) {
          const parsed = new Date(profile.birthdate + 'T00:00:00Z');
          if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.birthdate) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== profile.birthdate || profile.birthdate > el('birthdate').max) throw new Error('생년월일을 확인해 주세요.');
        }
        return Object.keys(profile).length ? profile : null;
      },
      metadata(profile) {
        return {
          moadoom_profile: profile,
          moadoom_profile_notice_version: profile && optionalFields.some(key => profile[key]) ? (requiredBasic ? version : '2026-11-28-2') : null,
          ...(signup ? { moadoom_basic_notice_version: version } : {})
        };
      }
    };
  }
  window.MoadoomMemberProfile = { mount };
})();
