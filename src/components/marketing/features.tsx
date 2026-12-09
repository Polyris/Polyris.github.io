"use client"

import { useState, useEffect, useRef } from "react"
import type { ReactNode } from "react"
import Link from "next/link"
import {
  Zap,
  ArrowDown,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  ExternalLink,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { siteConfig } from "@/config/site"

const ANIM_STEPS = 5
const STEP_MS = 1400

function DiagramNode({
  label,
  sub,
  accent,
  isActive,
  children,
}: {
  label: string
  sub?: string
  accent?: string
  isActive?: boolean
  children?: ReactNode
}) {
  return (
    <div
      className={`rounded-sm border px-3 py-2 transition-colors duration-500 ${
        isActive ? "border-brand/50 bg-brand/5" : "border-border bg-card"
      } ${accent ? `border-l-2 ${accent}` : ""}`}
    >
      <p className="text-foreground font-mono text-xs font-semibold">{label}</p>
      {sub && <p className="text-muted-foreground mt-0.5 font-mono text-[10px]">{sub}</p>}
      {children}
    </div>
  )
}

function DiagramArrow({ isActive }: { isActive?: boolean }) {
  return (
    <div className="flex justify-center py-0.5">
      <ArrowDown
        className={`h-4 w-4 transition-colors duration-500 ${isActive ? "text-brand animate-bounce" : "text-muted-foreground/50"}`}
      />
    </div>
  )
}

function ServerlessVisual() {
  const [step, setStep] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    timerRef.current = setInterval(() => setStep((s) => (s + 1) % ANIM_STEPS), STEP_MS)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  return (
    <Card className="gap-0 overflow-hidden border py-0">
      <div className="border-border/40 bg-muted/30 border-b px-4 py-3">
        <span className="text-foreground text-sm font-medium">How a pipeline runs</span>
      </div>

      <div className="p-5">
        <DiagramNode
          label="EventBridge Schedule"
          sub="starts the pipeline on schedule  ·  no always-on process"
          accent="border-l-yellow-500/70"
          isActive={step === 0}
        >
          <div className="mt-1.5 flex items-center gap-1">
            <Zap className="h-3 w-3 text-yellow-500" />
            <span className="text-muted-foreground font-mono text-[10px]">aws:scheduler</span>
          </div>
        </DiagramNode>

        <DiagramArrow isActive={step === 1} />

        <DiagramNode
          label="Dispatcher  (Lambda)"
          sub="wakes on each state change  ·  checks dependencies + trigger rules"
          accent="border-l-brand"
          isActive={step === 1}
        />

        <DiagramArrow isActive={step === 2} />

        <DiagramNode label="run_task  (one execution per task)" isActive={step === 2}>
          <p className="text-muted-foreground mt-1 font-mono text-[10px]">runs the work in →</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {[
              { l: "Lambda", c: "text-blue-400" },
              { l: "Glue", c: "text-teal-400" },
              { l: "Athena", c: "text-purple-400" },
              { l: "ECS", c: "text-orange-400" },
              { l: "Batch", c: "text-pink-400" },
              { l: "EMR", c: "text-yellow-500" },
              { l: "Step Functions", c: "text-rose-400" },
            ].map(({ l, c }) => (
              <span key={l} className={`font-mono text-[10px] font-semibold ${c}`}>
                {l}
              </span>
            ))}
          </div>
        </DiagramNode>

        <div className="my-1 flex justify-center gap-12 py-0.5">
          <ArrowDown
            className={`h-4 w-4 transition-colors duration-500 ${step === 3 ? "animate-bounce text-green-500" : "text-green-500/60"}`}
          />
          <ArrowDown
            className={`h-4 w-4 transition-colors duration-500 ${step === 4 ? "animate-bounce text-yellow-500" : "text-yellow-500/60"}`}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div
            className={`rounded-sm border border-l-2 px-3 py-2 transition-colors duration-500 ${
              step === 3
                ? "border-border border-l-green-500 bg-green-500/15"
                : "border-border border-l-green-500/60 bg-green-500/5"
            }`}
          >
            <p className="text-foreground font-mono text-[10px] font-semibold">ON SUCCESS</p>
            <p className="text-muted-foreground mt-0.5 font-mono text-[10px]">
              wakes dispatcher → next tasks
            </p>
          </div>
          <div
            className={`rounded-sm border border-l-2 px-3 py-2 transition-colors duration-500 ${
              step === 4
                ? "border-border border-l-yellow-500 bg-yellow-500/15"
                : "border-border border-l-yellow-500/60 bg-yellow-500/5"
            }`}
          >
            <p className="text-foreground font-mono text-[10px] font-semibold">ON FAILURE</p>
            <p className="text-muted-foreground mt-0.5 font-mono text-[10px]">
              run waits for your decision
            </p>
          </div>
        </div>

        <p className="text-muted-foreground/60 mt-4 font-mono text-[10px]">
          # scales to zero between runs — no idle processes
        </p>
      </div>
    </Card>
  )
}

const COST_BREAKDOWN_URL = "https://github.com/Polyris/polyris#cost"
// Copied from the polyris README, section Cost. Update both together (CLAUDE.md, Rule 7).
const ORCHESTRATION_ESTIMATE = "~$2–4"
const ESTIMATE_AS_OF = "November 2026"

const paysFor = [
  "Step Functions state transitions",
  "Lambda invocations that coordinate tasks",
  "DynamoDB reads, writes, and storage",
  "CloudWatch Logs",
]

const doesNotPayFor = [
  "Always-on orchestration scheduler processes",
  "Idle orchestration workers",
  "Provisioned metadata database servers",
  "Reserved orchestration compute capacity",
]

export function Features() {
  return (
    <section className="border-border/40 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <ServerlessVisual />
          <div>
            <p className="text-brand mb-3 text-xs font-semibold tracking-widest uppercase">
              Why Polyris
            </p>
            <h2 className="text-foreground mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Less infrastructure to maintain.
            </h2>
            <p className="text-muted-foreground mb-6 text-base sm:text-lg">
              AWS handles execution. Polyris gives your team the Python workflow, scheduling, and
              tools to operate it—without an orchestration server to run.
            </p>
            <div className="mb-6 space-y-4">
              <p className="text-muted-foreground text-sm">
                <strong className="text-foreground">Bring your AWS jobs together.</strong>{" "}
                Coordinate Lambda, Glue, Athena, ECS, Batch, EMR, and nested Step Functions with
                Python dependencies and trigger rules, or start a pipeline when another one produces
                the data it needs.
              </p>
              <p className="text-muted-foreground text-sm">
                <strong className="text-foreground">Validate before you deploy.</strong> Check your
                workflow and preview the generated Step Functions definition locally, before
                deploying to AWS.
              </p>
              <p className="text-muted-foreground text-sm">
                <strong className="text-foreground">Keep execution visible.</strong> Your workflows
                run as Step Functions in your AWS account, with execution history you can inspect
                and a console to manage your pipelines.
              </p>
            </div>
            <Link
              href="https://github.com/Polyris/polyris/blob/main/docs/architecture/ARCHITECTURE.md"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:text-brand inline-flex items-center text-sm font-medium transition-colors"
            >
              Architecture <ChevronRight className="ml-1 h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

export function CostSection() {
  return (
    <section className="border-border/40 bg-muted/30 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-brand mb-3 text-xs font-semibold tracking-widest uppercase">Cost</p>
          <h2 className="text-foreground mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Pay for runs, not for uptime.
          </h2>
          <p className="text-muted-foreground mb-12 text-base sm:text-lg">
            Traditional orchestrators keep a scheduler, workers, and a database server running
            around the clock. Polyris coordinates workflows on demand with Step Functions, so you
            don&apos;t reserve orchestration compute for the hours between runs. Put your budget
            into processing data and give your team fewer servers to maintain.
          </p>
        </div>

        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="p-6">
            <p className="text-muted-foreground mb-4 text-xs font-semibold tracking-widest uppercase">
              You pay for
            </p>
            <ul className="space-y-3">
              {paysFor.map((item) => (
                <li key={item} className="text-foreground flex items-start gap-2.5 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-6">
            <p className="text-muted-foreground mb-4 text-xs font-semibold tracking-widest uppercase">
              You don&apos;t pay for
            </p>
            <ul className="space-y-3">
              {doesNotPayFor.map((item) => (
                <li key={item} className="text-muted-foreground flex items-start gap-2.5 text-sm">
                  <XCircle className="text-muted-foreground/40 mt-0.5 h-4 w-4 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card className="mx-auto mt-6 max-w-3xl p-6">
          <div className="grid grid-cols-2 gap-6 sm:gap-12">
            <div>
              <p className="text-muted-foreground mb-3 text-xs font-medium">
                10 pipelines · ~10 tasks each · daily
              </p>
              <p className="text-foreground text-4xl font-bold">{ORCHESTRATION_ESTIMATE}</p>
              <p className="text-muted-foreground mt-1 text-sm">per month in orchestration</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-3 text-xs font-medium">
                A task that waits an hour vs. one minute
              </p>
              <p className="text-foreground text-4xl font-bold">Same</p>
              <p className="text-muted-foreground mt-1 text-sm">orchestration cost, roughly</p>
            </div>
          </div>
          <p className="text-muted-foreground/60 border-border/40 mt-6 border-t pt-4 text-xs">
            Orchestration only: Step Functions, Lambda, DynamoDB, and CloudWatch Logs. Cost grows
            with the steps of a run, not with how long they take. Estimates at AWS list prices in
            us-east-1 as of {ESTIMATE_AS_OF}.
          </p>
        </Card>

        <p className="text-muted-foreground/60 mt-4 text-center text-xs">
          Your own jobs — Glue, Lambda, containers, queries — bill separately at standard AWS rates.
          Polyris adds no percentage on top.
        </p>

        <div className="mt-6 text-center">
          <Link
            href={COST_BREAKDOWN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground hover:text-brand inline-flex items-center text-sm font-medium transition-colors"
          >
            See full cost breakdown <ChevronRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}

export function GetStartedSection() {
  return (
    <section className="border-border/40 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-foreground mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Start with a Python file.
          </h2>
          <p className="text-muted-foreground mb-8 text-base sm:text-lg">
            Explore the DSL, validate a pipeline, and preview its execution graph locally. When you
            are ready, deploy Polyris to your AWS account and connect your jobs.
          </p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              nativeButton={false}
              size="lg"
              render={<Link href={siteConfig.tryItNow} target="_blank" rel="noopener noreferrer" />}
            >
              Try locally
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              nativeButton={false}
              variant="outline"
              size="lg"
              render={
                <Link href={siteConfig.quickstart} target="_blank" rel="noopener noreferrer" />
              }
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Deploy to AWS
            </Button>
          </div>
          <p className="text-muted-foreground mt-4 text-sm">
            Local exploration needs Python 3.11+, with no AWS account required. Installing the
            platform in your AWS account is one command,{" "}
            <code className="text-foreground font-mono">polyris-up</code>, and takes about 5–6
            minutes.
          </p>
        </div>
      </div>
    </section>
  )
}
