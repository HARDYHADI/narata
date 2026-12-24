"use client";

import { useState } from "react";
import { memberName } from "@/lib/balance/model";
import { fortuneOf } from "@/lib/fortune/fortune";
import { useMember } from "./member-gate";

const MAX_STARS = 5;
const DATE_FORMAT = new Intl.DateTimeFormat("ko-KR", { dateStyle: "full", timeZone: "Asia/Seoul" });

export default function FortuneCard() {
  const { userId, names } = useMember();
  const [now] = useState(() => new Date());
  const { overall, love, luckyItem } = fortuneOf(userId, now);

  return (
    <article className="card">
      <p className="meta">{DATE_FORMAT.format(now)}</p>
      <h1>{memberName(names, userId)}의 오늘의 운세</h1>
      <p className="stars" role="img" aria-label={`별 ${MAX_STARS}개 중 ${overall.stars}개`}>
        {"★".repeat(overall.stars)}{"☆".repeat(MAX_STARS - overall.stars)}
      </p>
      <p className="fortune-text">{overall.text}</p>
      <dl className="fortune-details">
        <dt>연애운</dt>
        <dd>{love}</dd>
        <dt>행운의 아이템</dt>
        <dd>{luckyItem}</dd>
      </dl>
      <p className="meta">재미로만 보세요. 밤 12시에 새 운세가 나와요.</p>
    </article>
  );
}
