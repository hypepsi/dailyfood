import { Wind } from "lucide-react";
import { FINDINGS_MIN_DAYS, type BloatFindings, type FoodFinding } from "@/lib/bloat";
import { BigStat, Card, ProgressBar, StatRow } from "./Card";

const compare = (f: FoodFinding) => `吃了 ${f.eaten} 天，胀 ${f.eatenBloated} 天${f.notEaten > 0 ? ` · 没吃 ${f.notEaten} 天，胀 ${f.notEatenBloated} 天` : ""}`;

function Rows({ title, tone, foods }: { title: string; tone: string; foods: FoodFinding[] }) {
  if (foods.length === 0) return null;
  return (
    <div className="mt-4">
      <h3 className={`text-[13px] font-bold ${tone}`}>{title}</h3>
      <ul className="mt-1 divide-y divide-line">
        {foods.map((f) => (
          <li key={f.food} className="py-2.5 last:pb-0">
            <span className="block font-semibold">{f.food}</span>
            <span className="num block text-[13px] text-muted">{compare(f)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chips({ title, foods }: { title: string; foods: FoodFinding[] }) {
  if (foods.length === 0) return null;
  return (
    <div className="mt-4">
      <h3 className="text-[13px] font-bold text-muted">{title}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {foods.slice(0, 10).map((f) => (
          <span key={f.food} className="rounded-full bg-track px-2.5 py-0.5 text-xs font-medium text-ink">
            {f.food}
            <span className="num text-muted"> · {f.eaten} 天</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** 把用户点的“哪天胀了”和那天吃的东西对起来，找个人的易胀气食物。全部由程序数出来 */
export function BloatFindingsCard({ findings }: { findings: BloatFindings }) {
  const of = (v: FoodFinding["verdict"]) => findings.foods.filter((f) => f.verdict === v);
  return (
    <Card icon={Wind} title="胀气元凶">
      {!findings.ready ? (
        <>
          <BigStat label="已对照" value={`${findings.days}`} unit={`/ ${FINDINGS_MIN_DAYS} 天`} />
          <ProgressBar value={findings.days} max={FINDINGS_MIN_DAYS} />
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            每天在首页「胀气」卡片上点一下当天胀不胀。满 {FINDINGS_MIN_DAYS} 天后，这里会把胀气的日子和吃的东西对起来，找出你自己的易胀气食物。
          </p>
        </>
      ) : (
        <>
          <BigStat label="胀气的日子" value={`${findings.bloatedDays}`} unit={`/ ${findings.days} 天`} tone={findings.bloatedDays === 0 ? "accent" : "caution"} />
          {findings.suggestion && <p className="mt-3 rounded-2xl bg-tint px-4 py-3 text-sm font-medium leading-relaxed text-accent-deep">{findings.suggestion}</p>}
          <Rows title="嫌疑大" tone="text-danger" foods={of("suspect")} />
          <Rows title="几乎天天吃，没法比较" tone="text-caution" foods={of("daily")} />
          <Chips title="看起来没事" foods={of("fine")} />
          <Chips title="还看不出来" foods={of("unclear")} />
          <StatRow
            stats={[
              { label: "对照天数", value: `${findings.days} 天` },
              { label: "估分高的日子", value: `${findings.highScore.days} 天` },
              { label: "其中真的胀了", value: findings.highScore.days ? `${findings.highScore.bloated} 天` : "—" },
            ]}
          />
          <p className="mt-3 text-[13px] leading-relaxed text-muted">天数越多越准。现在的结论只是线索，停几天再吃回来试一次，最能确认。</p>
        </>
      )}
    </Card>
  );
}
