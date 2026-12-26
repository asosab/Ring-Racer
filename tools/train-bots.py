"""Fit a reaction offset and aim bias against simulated noisy passes."""
import json
import math
import random
from pathlib import Path

rng = random.Random(24)
mean = [0.25, 0.18]
spread = [0.65, 0.45]

def reward(policy, samples):
    offset, bias = policy
    total = 0
    for reaction_noise, aim_noise in samples:
        distance = abs(offset + reaction_noise)
        error = abs(bias + aim_noise)
        if distance <= 1.45 and error <= .25:
            total += 100 + (25 if distance <= .65 and error <= .10 else 0)
    return total / len(samples)

samples = [(rng.gauss(0, .48), rng.gauss(0, .12)) for _ in range(1800)]
for _ in range(18):
    candidates = [[rng.gauss(mean[i], spread[i]) for i in range(2)] for _ in range(64)]
    elite = sorted(candidates, key=lambda p: reward(p, samples), reverse=True)[:12]
    mean = [sum(p[i] for p in elite) / len(elite) for i in range(2)]
    spread = [max(.015, math.sqrt(sum((p[i]-mean[i])**2 for p in elite)/len(elite))) for i in range(2)]
out = {"reaction_offset": round(mean[0], 4), "aim_bias": round(mean[1], 4),
       "reaction_noise": .48, "aim_noise": .12,
       "evaluation_reward": round(reward(mean, samples), 2),
       "method": "cross-entropy search on simulated passes"}
(Path(__file__).resolve().parents[1] / "assets" / "bot-policy.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
print(out)
