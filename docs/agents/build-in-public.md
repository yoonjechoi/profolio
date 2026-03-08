# Build-in-Public Post Convention

## Overview

작업 **완료 후** build-in-public 글을 작성한다.
서비스의 타겟 오디언스를 대상으로, 플랫폼별 톤과 포맷에 맞춰 **두 벌**을 생성한다.

| Platform           | Language | Audience                      | Tone                                   |
| ------------------ | -------- | ----------------------------- | -------------------------------------- |
| **Threads** (Meta) | Korean   | 한국어권 서비스 사용자·관심층 | 친근하고 대화체, 공감형                |
| **X** (Twitter)    | English  | Global service audience       | Concise, builder-voice, hashtag-driven |

## When to Write

- 작업 세션 종료 시 (PR 생성 직전 또는 직후)
- 의미 있는 변경이 있을 때만 작성 (typo 수정, config만 바꾼 경우 스킵)

### Skip Conditions

아래에 해당하면 build-in-public 글을 **작성하지 않는다**:

- `chore` only 커밋 (의존성 업데이트, config 변경)
- `docs` only 커밋 (문서 수정만)
- `style` only 커밋 (포매팅만)
- 테스트만 추가/수정한 경우

## Output Format

`docs/build-in-public/` 디렉토리에 날짜 기반으로 저장한다.

```
docs/build-in-public/
  YYYY-MM-DD-<slug>.md
```

### File Structure

```markdown
# Build-in-Public: <date>

## What Changed

<1-2 sentence summary of the work>

---

## Threads (Korean)

<threads post content>

---

## X (English)

<x post content>
```

## Platform-Specific Guidelines

### Threads (Korean)

- **Language**: Korean only
- **Length**: 200-500자 (Threads는 500자 제한)
- **Tone**: 빌더의 일상 공유. "~했어요", "~하고 있어요" 체.
- **Structure**:
  1. Hook — 오늘 뭘 했는지 한 줄 요약
  2. Context — 왜 이 작업을 했는지 (사용자 관점의 가치)
  3. Insight — 과정에서 배운 것, 고민한 것
  4. CTA (optional) — 의견 요청, 다음 스텝 공유
- **DO**:
  - 기술 용어를 사용자 언어로 번역 ("API 응답 속도 개선" → "로딩이 더 빨라져요")
  - 이모지 자연스럽게 활용
  - 서비스가 사용자에게 주는 가치 중심으로 이야기
- **DON'T**:
  - 코드 스니펫 붙여넣기
  - 내부 기술 스택 나열
  - 영어 혼용 (필수 고유명사 제외)

#### Threads Example

```
오늘 예약 알림 기능을 완성했어요 🎉

예약 시간 30분 전에 푸시 알림이 가는 건데,
"알림 안 와서 예약 놓쳤어요" 피드백이 꽤 있었거든요.

처음엔 단순히 타이머만 걸려고 했는데,
시간대별로 알림 시점을 다르게 해야 할지 고민이 많았어요.
결국 사용자가 직접 알림 시간을 선택할 수 있게 했습니다.

다음은 카카오톡 알림 연동이에요.
혹시 알림 관련해서 원하시는 거 있으면 편하게 말씀해주세요!
```

### X (English)

- **Language**: English only
- **Length**: 280 characters max (single tweet) or thread (2-4 tweets)
- **Tone**: Builder sharing progress. Direct, authentic, no corporate speak.
- **Structure**:
  - **Single tweet**: Hook + what you shipped + user value
  - **Thread**: Tweet 1 = hook, Tweet 2-3 = detail/insight, Last = CTA
- **Hashtags**: 1-3 relevant ones. Place at end.
- **DO**:
  - Lead with user value, not tech details
  - Use numbers/metrics when available ("cut load time by 40%")
  - Tag relevant communities or tools if appropriate
- **DON'T**:
  - Thread everything — single tweet if it fits
  - Overuse hashtags (max 3)
  - Start with "Just shipped..." or "Excited to announce..." (overused)

#### X Example — Single Tweet

```
Booking reminders are live — get notified 30min before your reservation.

No more missed bookings. You pick when the alert fires.

Kakao notifications next.

#buildinpublic #saas
```

#### X Example — Thread

```
[1/3]
Missed reservations were our #1 support ticket.

Today we shipped booking reminders — push notifications before your reservation time.

[2/3]
The interesting part: we almost hard-coded "30 min before" as the default.

User interviews showed people want different lead times for different booking types. So we made it configurable.

[3/3]
Next up: Kakao Talk integration for the Korean market.

What notification channels matter most to you?

#buildinpublic
```

## Content Derivation Rules

글의 내용은 **실제 작업 내역**에서 도출한다.

| Source          | How to Use           |
| --------------- | -------------------- |
| Commit messages | 작업 요약의 기반     |
| PR description  | 변경의 맥락과 이유   |
| Todo list       | 작업 범위 파악       |
| Test names      | 사용자 시나리오 추출 |

### Translation, Not Duplication

한국어/영어 글은 **번역이 아니라 각 플랫폼에 맞는 재작성**이다.

- 같은 사실을 전달하되, 톤·길이·문화적 맥락이 다르다
- Threads는 서사형, X는 임팩트형
- 한국어 글에서 자연스러운 표현이 영어로 직역되면 어색할 수 있으므로 독립적으로 작성

## Agent Workflow

1. 작업 완료 → PR 생성
2. 커밋 히스토리 + PR 내용을 기반으로 글 소재 정리
3. `docs/build-in-public/YYYY-MM-DD-<slug>.md` 파일 생성
4. Threads (Korean) 섹션 작성
5. X (English) 섹션 작성
6. 파일 커밋 (별도 커밋: `📝 docs: build-in-public 포스트 작성`)

## Customization

프로젝트에 맞게 아래를 수정한다:

- **Service description**: `{SERVICE_DESCRIPTION}` — 서비스 한 줄 설명 (예: "소규모 매장을 위한 예약 관리 서비스")
- **Target audience**: `{TARGET_AUDIENCE}` — 타겟 오디언스 (예: "자영업자, 소상공인")
- **Hashtags**: `{HASHTAGS}` — X에서 사용할 기본 해시태그 (예: "#buildinpublic #saas #booking")

이 값들을 프로젝트 시작 시 설정하면, 글 톤과 내용이 자동으로 맞춰진다.
