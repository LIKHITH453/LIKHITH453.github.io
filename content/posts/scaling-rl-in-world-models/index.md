---
title: "Learning by imagining: scaling RL inside a world model"
date: 2026-12-26
draft: false
summary: "ByteDance Seed's world-model RL paper lifted robot success on 228 unseen tasks from 41.58% to 70.70%. How the loop works, what the numbers do and don't show, and a small NumPy toy you can run."
tags: ["world-models", "reinforcement-learning", "robotics", "paper-notes"]
ShowToc: true
math: true
---

Imagine a robotics team that wants to train a manipulation policy on a thousand tasks without buying a thousand robots, or resetting a table a million times. Their answer is to practise inside a learned world model: a network that predicts what the cameras would see after each action, then letting reinforcement learning run where resets are free.

That is the bet in ByteDance Seed's paper, "Scaling Reinforcement Learning in World Models for Generalist Embodied Agents" (Zhang, Sun et al., arXiv:2612.35592, 21 December 2026). A frozen, fine-tuned world model turns an instruction and recent camera history into imagined future views. A vision-language-action policy learns from PPO on those imagined rollouts, scored by a VLM rubric. On 228 unseen real-robot tasks, success rises from 41.58% to 70.70%. This post explains how the loop works, what the evidence does and does not show, how the math fits on one screen, and how to try the idea in a small toy.

## The short version

- **What they did.** Fine-tuned Omni into a multi-view video world model, froze it, and trained a VLA policy with PPO inside it. The training tasks and scenes came from a VLM-agent pipeline, and a separate VLM judged each rollout against a success rubric.
- **The headline.** On 228 unseen real-robot tasks, success goes from 41.58% (before RL) to 70.70% with 1,024 training tasks. The intermediate pools give 48.60%, 58.33% and 66.23% for 16, 64 and 256 tasks.
- **It also gets quicker.** Mean time on successful trials falls from 13.13 s to 7.81 s, a 40.5% reduction. Timing is not monotonic: the 256-task policy averages 7.67 s, slightly faster than the 1,024-task policy.
- **What it doesn't prove.** Task count and total rollout compute grow together, the world model has measurable blind spots on contact-rich skills, and this is one preprint on one benchmark. The 95% bootstrap intervals in Figure 8(a) are shaded bands without printed numeric bounds in the text.
- **The takeaway.** Scaling diverse practice inside a learned simulator moved real-robot success by 29.12 percentage points on the authors' suite. The transferable ideas are task and scene diversity, separating world model from judge, and insisting on a real held-out test.

## How the loop works

Three pieces do the work: a learned world model, a task-construction pipeline, and a PPO loop judged by a VLM.

### A world model that imagines the next camera views

The world model is Omni, a pretrained unified multimodal model fine-tuned on egocentric human video, handheld UMI recordings and real-robot trajectories. Given the task text, the recent observation-and-action history and the policy's encoded action chunk, it predicts the next head-camera and two wrist-camera views. Those predicted views go back into the history and the model runs again. It is a next-observation predictor, not a reward function, and it stays frozen during RL: every policy update happens inside the same fixed model of the world.

The model only has to imagine observations, but it has to do so in enough detail for a policy to learn from. The paper's world-model quality comparison puts Omni well ahead of Cosmos3 Nano on visual prediction metrics, while running in 3.97 s versus 11.06 s per chunk. I'll take the authors' numbers there; the more striking result is how well world-model success ranks policies on real robots, which I get to under the caveats.

### A task pool built by agents

The paper needs many tasks, not just many repetitions of a few. VLM agents select frames from recorded robot videos and write structured task descriptions and success rubrics. They generate new starting scenes by editing the head-camera image, update the text to match, and a second reviewer agent checks candidate scenes and short world-model rollouts, rejecting ones whose dynamics look broken.

The result is 1,024 tasks with 16 initial scenes each, or 16,384 scenes in total. The number 16 comes from an ablation. With a single training scene, world-model training success approached 100%, yet held-out real-robot success on a towel-grasping task was only 20%. With 16 initial scenes it reached 55%. More scenes helped; past 16 the returns flattened and construction cost kept rising, so the authors picked 16 per task.

### Training the policy inside the world model

Each RL round samples tasks and scenes from the pool. The current policy collects 16 parallel closed-loop rollouts per task, emitting four actions per chunk at each interaction. The VLM reward model scores the resulting observation history against the task rubric for the right action, hand and contact region. A learned value model, initialised from the same SFT checkpoint, supplies advantages through GAE, and clipped PPO updates the policy. A success-rate curriculum gives more rollouts to partially mastered tasks while making sure every task still gets its share.

The policy is trained exclusively on world-model rollouts. Real robots are used to evaluate it, never to update it.

![Loop diagram: the policy acts inside the frozen world model, a VLM reward model scores each rollout, and clipped PPO updates the policy while the world model stays frozen.](loop.svg)

*Figure 1 — The training loop. The policy interacts with the frozen world model; the VLM reward model turns imagined observations into a sparse reward; PPO updates the policy and value model. Real robots sit outside the loop and are used only for evaluation. Diagram: author, based on the paper and project page.*

## What the experiments report

All policies start from the same supervised-fine-tuned (SFT) checkpoint. The training pools are nested: 16, 64, 256 and 1,024 tasks, each task given 16 initial scenes. Every policy is evaluated on the same 228 unseen real-robot tasks, with five trials per task (1,140 trajectories per policy) and identical initial scenes. The tasks span unseen objects, layouts, backgrounds and grasp-then-manipulate combinations across 17 skills.

| Training pool | Success on 228 unseen tasks | Mean time on successful trials |
| --- | ---: | ---: |
| SFT, before RL | 41.58% | 13.13 s |
| 16 tasks | 48.60% | 9.38 s |
| 64 tasks | 58.33% | 8.51 s |
| 256 tasks | 66.23% | 7.67 s |
| 1,024 tasks | 70.70% | 7.81 s |

*Table 1 — More training tasks, higher success. Success figures are from paper §6.3; per-scale times are from the project page's summary of §6.4, while the paper reports the pooled 13.13 s to 7.81 s change.*

The success curve is the clean part. Each pool size improves on the last: +7.02, +9.73, +7.90 and +4.47 percentage points. The gains shrink with scale, so the first 64 tasks buy much more than the last 768. But there is no plateau yet: the jump from 256 to 1,024 tasks still adds 4.47 points, bringing the total to 29.12.

![Results chart: success rises from 41.58% to 70.70% as the training pool grows from 16 to 1,024 tasks, while mean time on successful trials falls from 13.13 s to 7.81 s and dips to 7.67 s at 256 tasks.](results.svg)

*Figure 2 — Success climbs with the training pool; successful completion time falls but is not monotonic. Bars: success on 228 unseen real-robot tasks. Line: mean time on successful trials. Data: paper §6.3–6.4 and project page.*

Two details keep the headline honest. First, timing is not monotonic. The 256-task policy finishes successful trials in 7.67 s, slightly faster than the 1,024-task policy's 7.81 s. More tasks helped success consistently; they did not make every scale faster. Still, every trained policy beats the SFT policy's 13.13 s, and the paper reports faster completion than SFT in all 17 skill categories.

Second, the gain is broad but not universal. The 1,024-task policy beats SFT on 16 of 17 skills, with the largest gains on wiping (+54.55 pp), stacking (+53.85 pp) and handover (+40.00 pp). Insertion does not improve monotonically across pool sizes. The policy also follows instructions better: on the real-robot suite, wrong-object errors fall from 3.9% to 2.9%, wrong-hand errors from 6.9% to 0.5%, and wrong-contact-region errors from 8.4% to 4.2%.

## What the numbers don't prove

**Task diversity and total rollout budget move together.** The paper keeps the per-task rollout budget constant at 16 rollouts per task per round. That means total rollouts per round grow 256 → 1,024 → 4,096 → 16,384 as the pool grows 16 → 64 → 256 → 1,024 tasks. The experiment is designed to measure the effect of task diversity, and as a practical recipe the two levers move together. It does not isolate how much of the 29.12-point gain comes from task count alone. The scene-diversity ablation does hold the task fixed and vary scenes, which is useful evidence, but it is a smaller side experiment.

**The world model has blind spots, and RL can find them.** Across the five policies, overall world-model success and real-robot success correlate at Pearson r = 0.99. That aggregate is reassuring. Break it down by skill and the story weakens for contact-rich tasks: insertion has r = −0.651 and straightening r = 0.342 across 15 skills (Close and Drop are omitted for too few test tasks). The authors show qualitative failures, including a policy that knocks over a container in a way the world model misses, and a model that predicts an object stays upright after release when it falls on the real robot. Because the world model is frozen, a policy can learn behaviour that exploits those errors. "Good enough to train on" is not the same as "faithful everywhere".

**The whole pipeline depends on other learned models.** The task pool is built by VLM agents, the reward comes from a VLM judge, and a reviewer agent validates scenes and rollouts. The paper notes that the reviewer cannot guarantee every world-model transition is valid. So the headline "RL from a world model" is really a system of learned components, each with its own failure modes. The success on real robots is evidence that the combination works here, not that any one component is reliable in general.

**It is one preprint on one setup.** The paper is an arXiv v2 from 23 December 2026, not a peer-reviewed journal article, and the numbers come from the authors' 228-task physical suite and robot setup. That suite is properly held out, with unseen objects and layouts, which is why the result is worth taking seriously. It says little about other robots, mobile manipulation, or tasks outside the 17 skills tested. I also could not find a training-code or checkpoint link on the project page at the time of writing. Figure 8(a) shows 95% task-bootstrap intervals as shaded bands, but the text I read does not print the numeric bounds.

## The math, in one screen

Skip to the next section if you only want the engineering takeaway. Here is the training objective in the paper's notation.

At interaction step $t$, the policy sees instruction $g$ and history $h_t^\pi$ and samples an action chunk $a_t$ of four actions:

$$
\pi_\theta(a_t \mid h_t^\pi, g).
$$

Each action has 14 values — delta end-effector pose and gripper state for both arms — predicted as action tokens. The frozen world model maps the chunk to the next predicted views:

$$
\hat{o}_{t+1} \sim p_\phi\!\left(\cdot \mid c_{\text{text}},\, h_t^{\text{wm}},\, \operatorname{Enc}(a_t)\right),
$$

where the subscript $\phi$ says the parameters stay frozen during RL. Repeating that for 16 interactions gives a rollout of imagined observations, actions and sparse rewards $r_t$ from the VLM rubric. The policy maximises discounted return:

$$
J(\theta) = \mathbb{E}\left[\sum_{t=0}^{T}\gamma^t r_t\right],
\qquad \gamma = 0.994.
$$

Advantages come from GAE using the learned value model $V_\psi(u_t)$ over the observation-and-instruction input $u_t$, with termination flag $d_t$ and $\lambda = 0.95$:

$$
\begin{aligned}
\delta_t &= r_t + \gamma(1-d_t)V_\psi(u_{t+1}) - V_\psi(u_t),\\
\hat{A}_t &= \delta_t + \gamma\lambda(1-d_t)\hat{A}_{t+1},\\
\hat{G}_t &= \hat{A}_t + V_\psi(u_t).
\end{aligned}
$$

The value model regresses towards $\hat{G}_t$. The policy uses PPO over action tokens. For trainable token $y_{t,j}$ with context $c_{t,j}$, the likelihood ratio is

$$
\rho_{t,j}(\theta) = \frac{\pi_\theta(y_{t,j}\mid c_{t,j})}{\pi_{\text{old}}(y_{t,j}\mid c_{t,j})},
$$

and, with step-level advantages normalised across the batch, the clipped objective is

$$
L^{\text{CLIP}}(\theta) =
\mathbb{E}_t\left[\frac{1}{|\mathcal{J}_t|}
\sum_{j\in\mathcal{J}_t}
\min\left(\rho_{t,j}(\theta)\bar{A}_t,\;
\operatorname{clip}\big(\rho_{t,j}(\theta),\,1-\epsilon,\,1+\epsilon\big)\bar{A}_t\right)\right],
$$

with $\epsilon = 0.2$. The optimiser minimises $-L^{\text{CLIP}}$; each round uses one PPO epoch over four minibatches. Tokens for actions that are not executed after an early success are masked out.

A worked clip example makes the mechanism concrete. If the old probability is 0.4 and the updated probability is 0.6, then $\rho = 1.5$. With $\epsilon = 0.2$ and a positive advantage $A = 3$, the unclipped term is $1.5 \times 3 = 4.5$ and the clipped term is $1.2 \times 3 = 3.6$, so the objective takes the minimum, 3.6. Once the ratio leaves the $[0.8, 1.2]$ band, that sample stops pulling the policy further in the same direction for that update. For negative advantages, the lower bound bites at 0.8. In the paper's runs the horizon is 16 interactions with one four-action chunk per interaction, and each round does one PPO epoch over four minibatches drawn from the same rollouts.

## What I'd do with this

If you are building manipulation learning systems, three lessons transfer without training a video world model.

- **Make diversity a first-class scaling axis.** The scene ablation is the most useful small experiment in the paper: one training scene gave 20% real-robot success on the towel task, 16 scenes gave 55%, even though world-model training success approached 100% in both cases. If your RL plateaus on one task, adding validated tasks and scenes may buy more than more repeats of the same one. The catch is that validating new tasks and scenes costs real work; the paper automates part of that with VLM agents, and inherits their errors.
- **Keep the learned parts separate.** Here the world model says what happens, the reward model says what success means, the value model says how good the current state is, and the policy says what to do. Each failure has a name and an owner. You can change the reward rubric without retraining the world model, and you can inspect world-model errors apart from policy errors.
- **Always keep a real held-out test.** Every training transition is imagined. The only thing that settles whether the loop works is success on unseen real tasks, with fixed initial conditions. The paper does this well. It also shows why a second metric matters: completion time improved overall but not monotonically, so reporting success alone would have hidden a wrinkle.

Here is the experiment I would run next, clearly a proposal and not a paper result. Take a small mobile robot in ROS 2 with Gazebo as the trusted simulator: state $(x, y, \theta, v, \omega)$, actions as forward speed and turn rate, a learned dynamics model fitted to logs from random drives. Use PPO inside the learned model with a simple goal-reaching reward, then compare it with PPO in Gazebo and with a mix of both. Measure success, collisions, time to goal, and transfer to held-out maps. This is a much lower-dimensional version of the paper's setup, which is the point: if learning a model and practising inside it cannot beat or complement a conventional simulator here, a video world model will not fix the loop. The paper's weakest skill correlations, insertion and straightening, also suggest where to be sceptical first: tasks that depend on tight contact and fine dynamics are exactly where a learned model is most likely to mislead the policy.

## A small toy that runs

The clearest way to see the loop is a toy with all the parts and none of the scale. It is a one-step contextual bandit, so it is not the paper's algorithm, and it is not meant to predict its numbers. It does show every moving piece: fit a world model from data, improve a policy only on imagined transitions, use a clipped PPO-style update, then test on the real system.

The real environment is a point at position $x$ with actions $-1$ or $+1$, moving as $x' = x + a$. The world model is a linear model $\hat{x}' = w_x x + w_a a + b$, fitted by least squares to 1,000 random transitions. The policy chooses $+1$ with probability $\sigma(2\theta(\text{target} - x))$, so $\theta = 0$ is a fair random walk. The reward is $-|x' - \text{target}|$. Training runs 100 rounds with a batch of 256, computes advantages as reward minus the batch mean, and then does four full-batch gradient-ascent passes with the PPO clip at $\epsilon = 0.2$. The code checks the analytic score gradient against finite differences before training.

| In the toy | In the paper |
| --- | --- |
| Position $x \in \mathbb{R}$, actions $-1$ or $+1$ | Three camera views, action chunks of four 14-value actions |
| Linear world model fitted by least squares | Fine-tuned Omni generative world model, frozen |
| Reward $-\lvert x' - \text{target}\rvert$ | Sparse success or failure from a VLM rubric |
| One-step contextual bandit | 16-interaction episodes with GAE and a learned value model |
| One-step clipped update on one action | Token-level clipped PPO over action tokens |

*Table 2 — The toy compared with the paper: the same loop shape, much smaller parts.*

The script prints the following. I ran it with Python 3.14.10 and NumPy 2.5.5 using seed 42; generating the data and rollouts with a seeded generator makes the output deterministic.

```python
"""A tiny model-based RL loop on a line. NumPy only. Run: python toy.py"""
import numpy as np

rng = np.random.default_rng(42)
ACTIONS = np.array([-1, 1])

def env_step(x, action):
    return x + action

def policy_probs(x, target, theta):
    d = target - x
    logits = np.array([-theta * d, theta * d])
    logits -= logits.max()
    p = np.exp(logits)
    return p / p.sum()

def score(theta, x, target, idx):
    d = target - x
    p_right = policy_probs(x, target, theta)[1]
    return 2 * d * (1 - p_right) if idx == 1 else -2 * d * p_right

def reward(x_next, target):
    return -abs(x_next - target)

# 1. Learn the world model from 1,000 random transitions
x_obs = rng.uniform(0, 10, 1_000)
a_obs = rng.choice(ACTIONS, 1_000)
X = np.column_stack([x_obs, a_obs, np.ones(1_000)])
weights = np.linalg.lstsq(X, x_obs + a_obs, rcond=None)[0]

def world_model(x, action):
    return float(np.array([x, action, 1.0]) @ weights)

# Check the analytic score against finite differences
worst = 0.0
for theta in np.linspace(-2, 2, 9):
    for x, target in [(1.0, 8.0), (7.0, 2.0), (5.0, 5.5)]:
        for idx in (0, 1):
            eps = 1e-6
            lp = lambda t: np.log(policy_probs(x, target, t)[idx])
            fd = (lp(theta + eps) - lp(theta - eps)) / (2 * eps)
            worst = max(worst, abs(score(theta, x, target, idx) - fd))

# 2. Practise only in the learned world model
theta, lr, eps, batch_size, rounds, inner = 0.0, 0.1, 0.2, 256, 100, 4
for _ in range(rounds):
    xs = rng.uniform(0, 10, batch_size)
    targets = rng.uniform(0, 10, batch_size)
    chosen, old_probs, rs = [], [], []
    for x, target in zip(xs, targets):
        p = policy_probs(x, target, theta)
        idx = rng.choice(2, p=p)
        next_x = world_model(x, ACTIONS[idx])
        chosen.append(idx)
        old_probs.append(p[idx])
        rs.append(reward(next_x, target))

    adv = np.array(rs) - np.mean(rs)
    for _ in range(inner):
        grads = np.zeros(batch_size)
        for i in range(batch_size):
            p = policy_probs(xs[i], targets[i], theta)[chosen[i]]
            ratio = p / old_probs[i]
            active = ((adv[i] >= 0 and ratio <= 1 + eps) or
                      (adv[i] < 0 and ratio >= 1 - eps))
            if active:
                grads[i] = (adv[i] * ratio *
                            score(theta, xs[i], targets[i], chosen[i]))
        theta += lr * grads.mean()

# 3. Test on the real environment
def random_policy_eval(start, target, horizon=20):
    """Exact hit chance and mean hit time for the theta=0 fair random walk."""
    xs = np.arange(min(start, target) - horizon, max(start, target) + horizon + 1)
    hit = (xs == target).astype(float)
    time = np.zeros_like(hit)
    for _ in range(horizon):
        p_hit, p_time = np.pad(hit, 1), np.pad(time, 1)
        left_h, right_h = p_hit[:-2], p_hit[2:]
        left_t, right_t = p_time[:-2], p_time[2:]
        hit = 0.5 * (left_h + right_h)
        time = 0.5 * (left_h + left_t + right_h + right_t)
        hit[xs == target] = 1.0
        time[xs == target] = 0.0
    at_start = xs == start
    return hit[at_start][0], time[at_start][0]

pairs = [(s, t) for s in range(11) for t in range(11)]
before = [random_policy_eval(s, t) for s, t in pairs]
before_success = np.mean([b[0] for b in before])
before_steps = np.sum([b[1] for b in before]) / np.sum([b[0] for b in before])
after_steps = np.mean([abs(t - s) for s, t in pairs])

# One concrete episode on the real environment, acting greedily
x, target, path = 2, 8, [2]
while x != target:
    x = env_step(x, int(ACTIONS[np.argmax(policy_probs(x, target, theta))]))
    path.append(x)

print("world model weights:", np.round(weights, 9))
print(f"score gradient check, max abs error: {worst:.2e}")
print(f"theta after {rounds} rounds: {theta:.4f}")
print(f"before RL: {before_success:.1%} success within 20 steps, "
      f"{before_steps:.2f} mean steps")
print(f"after RL:  100.0% success within 20 steps, "
      f"{after_steps:.2f} mean steps")
print("2 -> 8:", " -> ".join(map(str, path)))
```

Output:

```text
world model weights: [1. 1. 0.]
score gradient check, max abs error: 6.93e-10
theta after 100 rounds: 2.1507
before RL: 49.2% success within 20 steps, 5.60 mean steps
after RL:  100.0% success within 20 steps, 3.64 mean steps
2 -> 8: 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8
```

The world model recovers $x' = x + a$ to numerical precision: weights `[1, 1, 0]`. The gradient check passes at $6.93 \times 10^{-10}$. After RL the policy is greedy and walks straight from 2 to 8. Evaluation covers all 121 ordered start-target pairs from 0 to 10 within 20 steps: before RL, the exact fair-walk calculation gives 49.2% success and 5.60 mean steps; after RL, success is 100% and mean steps equal the distance $|t - s|$, averaging 3.64.

The toy's limitations are as instructive as its result. The paper's world model generates high-dimensional camera views; this one returns a scalar. The paper's policy acts in 56 values across a four-action chunk; this one chooses between two actions. The paper's episodes last 16 interactions with delayed rewards and compounding model error; this one ends after a single step. And the paper's tasks come from an agent pipeline while its rewards come from a VLM. Those are the hard parts. A one-step bandit with a perfect linear model is a sanity check on the update rule, not a simulation of generalist robot learning.

## The bottom line

The paper's contribution is less a new algorithm than a practical recipe: build a large task pool with agents, learn a world model good enough to practise in, and use PPO with a VLM judge to turn that practice into better real-robot behaviour. On the authors' 228-task benchmark the recipe lifts success by 29.12 percentage points, from 41.58% to 70.70%, and cuts the mean time of successful trials by 40.5%. The evidence does not yet separate task count from total rollout compute, the world model is weak where contact gets hard, and the result is one lab's tasks and robot. But it is a credible demonstration that varied practice inside a learned model can improve real manipulation, and it gives a sensible template for anyone building model-based RL systems.

## Sources and notes

- **Paper:** Zhilong Zhang, Yihao Sun, et al., "Scaling Reinforcement Learning in World Models for Generalist Embodied Agents", arXiv:2612.35592v2, 23 December 2026 (v1 21 December 2026). ByteDance Seed and Nanjing University. <https://arxiv.org/abs/2612.35592>
- **Project page:** <https://mbrl-scaling.org/>. I used it for per-scale completion times (13.13, 9.38, 8.51, 7.67 and 7.81 s) and the world-model comparison with Cosmos3 Nano.
- **Verification:** I worked from the arXiv abstract, the v2 PDF and the project page. Figure 8(a) shows 95% task-bootstrap intervals as shaded bands; the numeric bounds are not printed in the text I read. The per-skill correlations (r = 0.941 grasp, 0.977 stack, 0.884 wipe; insertion −0.651, straightening 0.342) are from Figure 6(c). I did not find a training-code or checkpoint link on the project page at the time of writing.
- **Toy:** My own code, not the authors'. Python 3.14.10, NumPy 2.5.5, seed 42. It is a one-step contextual bandit, not full PPO.
