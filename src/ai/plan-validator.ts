import { validateTargetUrl } from "@/lib/url-guard";
import type { DomSnapshot, PlannedAction, TestDepth } from "@/types/testing";
import { testPlanSchema, type TestPlan } from "./schemas";

const DESTRUCTIVE_ACTION_PATTERN =
  /\b(delete|remove|destroy|drop|logout|log out|sign out|purchase|buy now|pay now|checkout|unsubscribe|deactivate|reset password)\b/i;

const DANGEROUS_VALUE_PATTERN = /(javascript:|data:text\/html|<script\b)/i;

export interface PlanValidationResult {
  valid: boolean;
  objective: string;
  steps: PlannedAction[];
  rejectedReasons: string[];
}

/**
 * Validates and sanitizes AI-generated Playwright steps before sending them to the worker.
 * Enforces step limits, selector requirements, URL/SSRF safety, and blocks destructive actions
 * unless explicitly requested in the user's instructions.
 */
export function validateAndSanitizeTestPlan(params: {
  rawPlan: unknown;
  targetUrl: string;
  instructions?: string;
  maxSteps: number;
  domSnapshot: DomSnapshot;
  depth: TestDepth;
}): PlanValidationResult {
  const { rawPlan, targetUrl, instructions, maxSteps, domSnapshot, depth } = params;
  const parsed = testPlanSchema.safeParse(rawPlan);

  if (!parsed.success) {
    const fallback = buildFallbackTestPlan({ domSnapshot, depth, maxSteps, instructions });
    return {
      valid: false,
      objective: fallback.objective,
      steps: fallback.steps,
      rejectedReasons: ["AI test plan failed schema validation; using deterministic fallback plan."],
    };
  }

  const targetOrigin = new URL(targetUrl).origin;
  const allowDestructive = Boolean(instructions && DESTRUCTIVE_ACTION_PATTERN.test(instructions));
  const rejectedReasons: string[] = [];
  const sanitizedSteps: PlannedAction[] = [];

  // Steps 1 (NAVIGATE) and 2 (INSPECT) are already executed by the worker before PLAN stage.
  const availableActionBudget = Math.max(1, maxSteps - 2);
  let nextStepNumber = 3;

  for (const step of parsed.data.steps) {
    if (sanitizedSteps.length >= availableActionBudget) {
      break;
    }

    // Worker executes NAVIGATE & INSPECT initially; skip redundant initial steps
    if (step.actionType === "INSPECT") {
      continue;
    }

    if (step.selector && DANGEROUS_VALUE_PATTERN.test(step.selector)) {
      rejectedReasons.push(`Blocked unsafe selector on step "${step.description}".`);
      continue;
    }

    if (step.value && DANGEROUS_VALUE_PATTERN.test(step.value)) {
      rejectedReasons.push(`Blocked unsafe value on step "${step.description}".`);
      continue;
    }

    if (
      (step.actionType === "CLICK" || step.actionType === "FILL" || step.actionType === "SUBMIT") &&
      (!step.selector || step.selector.trim().length === 0)
    ) {
      rejectedReasons.push(`Skipped ${step.actionType} step missing a selector.`);
      continue;
    }

    if (!allowDestructive && DESTRUCTIVE_ACTION_PATTERN.test(`${step.description} ${step.selector ?? ""}`)) {
      rejectedReasons.push(`Blocked potentially destructive step "${step.description}".`);
      continue;
    }

    if (step.actionType === "NAVIGATE") {
      if (!step.value) {
        rejectedReasons.push(`Skipped NAVIGATE step missing target URL.`);
        continue;
      }
      let resolvedUrl: string;
      try {
        resolvedUrl = new URL(step.value, targetUrl).toString();
      } catch {
        rejectedReasons.push(`Skipped NAVIGATE step with invalid URL "${step.value}".`);
        continue;
      }

      const urlCheck = validateTargetUrl(resolvedUrl);
      if (!urlCheck.valid) {
        rejectedReasons.push(`Blocked unsafe NAVIGATE URL "${resolvedUrl}": ${urlCheck.error}`);
        continue;
      }

      // Keep autonomous navigation confined to the target origin
      if (new URL(urlCheck.normalizedUrl).origin !== targetOrigin) {
        rejectedReasons.push(`Blocked cross-origin NAVIGATE to ${urlCheck.domain}.`);
        continue;
      }

      sanitizedSteps.push({
        stepNumber: nextStepNumber++,
        actionType: "NAVIGATE",
        description: step.description,
        value: urlCheck.normalizedUrl,
      });
      continue;
    }

    sanitizedSteps.push({
      stepNumber: nextStepNumber++,
      actionType: step.actionType,
      description: step.description,
      selector: step.selector?.trim() || undefined,
      value: step.value,
      expectedText: step.expectedText,
    });
  }

  if (sanitizedSteps.length === 0) {
    const fallback = buildFallbackTestPlan({ domSnapshot, depth, maxSteps, instructions });
    return {
      valid: false,
      objective: fallback.objective,
      steps: fallback.steps,
      rejectedReasons: [
        ...rejectedReasons,
        "No valid executable steps remained after validation; using deterministic fallback plan.",
      ],
    };
  }

  return {
    valid: true,
    objective: parsed.data.objective,
    steps: sanitizedSteps,
    rejectedReasons,
  };
}

function extractDocumentedDemoCredentials(params: {
  instructions?: string;
  visibleTextExcerpt?: string;
}): { username?: string; password?: string } {
  const sources = [params.instructions ?? "", params.visibleTextExcerpt ?? ""].filter(Boolean);
  let username: string | undefined;
  let password: string | undefined;

  for (const text of sources) {
    if (!username) {
      const explicitUser = text.match(
        /(?:username|user(?:\s*name)?|login)\s*[:=]\s*["']?([A-Za-z0-9_.-]{3,64})["']?/i
      );
      if (explicitUser?.[1]) {
        username = explicitUser[1];
      } else {
        const acceptedUsers = text.match(
          /accepted\s+usernames?\s*(?:are)?\s*:\s*([A-Za-z0-9_.-]{3,64})/i
        );
        if (acceptedUsers?.[1]) {
          username = acceptedUsers[1];
        }
      }
    }

    if (!password) {
      const explicitPass = text.match(
        /(?:password\s+for\s+all\s+users|password|pass)\s*[:=]\s*["']?([^\s"']{3,64})["']?/i
      );
      if (explicitPass?.[1]) {
        password = explicitPass[1];
      }
    }
  }

  return { username, password };
}

export function buildFallbackTestPlan(params: {
  domSnapshot: DomSnapshot;
  depth: TestDepth;
  maxSteps: number;
  instructions?: string;
}): TestPlan {
  const { domSnapshot, depth, maxSteps, instructions } = params;
  const steps: PlannedAction[] = [];
  let nextStep = 3;
  const budget = Math.max(1, maxSteps - 2);
  const instructionText = instructions?.trim() || "";
  const wantsFormOrLogin = /\b(login|sign\s*in|auth|form|submit|checkout|cart|product)\b/i.test(
    instructionText
  );
  const creds = extractDocumentedDemoCredentials({
    instructions: instructionText,
    visibleTextExcerpt: domSnapshot.visibleTextExcerpt,
  });

  const passwordInput = domSnapshot.inputs.find(
    (input) => input.type?.toLowerCase() === "password"
  );
  const textInputs = domSnapshot.inputs.filter(
    (input) => !input.type || ["text", "search", "email"].includes(input.type.toLowerCase())
  );

  // If this looks like a login/form page and we should test forms (or standard depth), fill all relevant fields & submit
  if (depth === "STANDARD" || wantsFormOrLogin) {
    for (const input of textInputs.slice(0, 3)) {
      if (steps.length >= budget) break;
      const hint = `${input.name ?? ""} ${input.placeholder ?? ""} ${input.ariaLabel ?? ""} ${input.selector}`;
      const isUserField = /\b(user|username|login|email)\b/i.test(hint);
      const value =
        input.type?.toLowerCase() === "email"
          ? creds.username && creds.username.includes("@")
            ? creds.username
            : "qa-probe@example.com"
          : isUserField && creds.username
            ? creds.username
            : "SitePilot probe";

      steps.push({
        stepNumber: nextStep++,
        actionType: "FILL",
        description: `Fill input field "${input.name || input.placeholder || input.selector}"`,
        selector: input.selector,
        value,
      });
    }

    if (passwordInput && steps.length < budget) {
      if (creds.password) {
        steps.push({
          stepNumber: nextStep++,
          actionType: "FILL",
          description: `Fill password field "${passwordInput.name || passwordInput.placeholder || passwordInput.selector}"`,
          selector: passwordInput.selector,
          value: creds.password,
        });
      }
    }

    const submitButton = domSnapshot.buttons.find((btn) => {
      const label = `${btn.text ?? ""} ${btn.ariaLabel ?? ""} ${btn.selector}`.trim();
      if (DESTRUCTIVE_ACTION_PATTERN.test(label) && !wantsFormOrLogin) return false;
      return btn.type === "submit" || /\b(login|log in|sign in|submit|continue)\b/i.test(label);
    });

    if (submitButton && steps.length < budget && (wantsFormOrLogin || Boolean(creds.username && creds.password))) {
      const label = submitButton.text || submitButton.ariaLabel || submitButton.selector;
      steps.push({
        stepNumber: nextStep++,
        actionType: "SUBMIT",
        description: `Submit form via "${label.slice(0, 48)}"`,
        selector: submitButton.selector,
      });

      if (steps.length < budget) {
        steps.push({
          stepNumber: nextStep++,
          actionType: "ASSERT",
          description: "Observe resulting page after form submission",
          selector: "body",
        });
      }
    }
  }

  if (domSnapshot.links.length > 0 && steps.length < budget) {
    steps.push({
      stepNumber: nextStep++,
      actionType: "CHECK_LINKS",
      description: `Verify ${Math.min(domSnapshot.links.length, 10)} visible page links`,
    });
  }

  if (depth === "STANDARD") {
    const safeButtons = domSnapshot.buttons
      .filter((btn) => {
        const label = `${btn.text ?? ""} ${btn.ariaLabel ?? ""}`.trim();
        return !DESTRUCTIVE_ACTION_PATTERN.test(label) && btn.type !== "submit";
      })
      .slice(0, 2);

    for (const btn of safeButtons) {
      if (steps.length >= budget) break;
      const label = btn.text || btn.ariaLabel || btn.selector;
      steps.push({
        stepNumber: nextStep++,
        actionType: "CLICK",
        description: `Click interactive control "${label.slice(0, 48)}"`,
        selector: btn.selector,
      });
    }
  }

  if (steps.length === 0) {
    steps.push({
      stepNumber: nextStep,
      actionType: "ASSERT",
      description: "Verify primary page body renders visible content",
      selector: "body",
    });
  }

  return {
    objective: instructions?.trim()
      ? `Deterministic fallback audit for instructions: ${instructions.slice(0, 180)}`
      : "Deterministic functional & link health check",
    steps,
  };
}
