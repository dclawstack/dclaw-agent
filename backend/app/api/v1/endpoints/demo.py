"""Demo seed/clear endpoints.

These are intentionally isolated so the entire feature can be removed by
deleting this file and unregistering the router in `api.py`.
"""
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_session
from app.core.config import settings
from app.core.security import hash_password
from app.models.agent import AgentDefinition, AgentRun, StepLog
from app.models.marketplace_install import MarketplaceInstall
from app.models.memory import Memory
from app.models.team import AgentTeam, TeamRun
from app.models.user import User

router = APIRouter()


def _require_demo_enabled() -> None:
    """Fail-closed gate for the demo endpoints.

    These routes are unauthenticated by design AND destructive (clear wipes data)
    and privilege-granting (seed mints a demo access token). Left open they are an
    auth-bypass + data-loss vector, so they are disabled unless DEMO_ENABLED=true
    is set explicitly (never in production). 404 (not 403) so a disabled instance
    doesn't even advertise the feature.
    """
    if not settings.demo_enabled:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

DEMO_EMAIL = "demo@dclawstack.io"
DEMO_PASSWORD = "demo-pass-1234"
DEMO_DISPLAY = "Demo User"
# Memory page defaults to scope="global" — use the same so seeded memories show up there.
DEMO_MEMORY_SCOPE = "global"
DEMO_TEAM_PREFIX = "[Demo] "


# ---------------------------------------------------------------- agent specs

def _echo_agent(owner_id: uuid.UUID) -> AgentDefinition:
    return AgentDefinition(
        id=uuid.uuid4(),
        name="Echo Agent",
        description="A simple agent that echoes input through an LLM node.",
        owner_id=owner_id,
        nodes=[
            {"id": "input-1", "type": "input", "label": "User Input",
             "position": {"x": 100, "y": 200},
             "config": {"text": "Hello, world!"}},
            {"id": "llm-1", "type": "llm", "label": "LLM",
             "position": {"x": 300, "y": 200},
             "config": {"model": "llama3", "system_prompt": "You are a helpful assistant.",
                        "temperature": 0.7, "max_tokens": 256,
                        "prompt": "{{input-1.text}}"}},
            {"id": "output-1", "type": "output", "label": "Output",
             "position": {"x": 500, "y": 200}, "config": {}},
        ],
        edges=[
            {"id": "e1", "source": "input-1", "target": "llm-1"},
            {"id": "e2", "source": "llm-1", "target": "output-1"},
        ],
        entry_node_id="input-1",
        is_public=True,
    )


def _research_agent(owner_id: uuid.UUID) -> AgentDefinition:
    return AgentDefinition(
        id=uuid.uuid4(),
        name="Research Bot",
        description="Search the web for a topic, then summarise the findings.",
        owner_id=owner_id,
        nodes=[
            {"id": "input-1", "type": "input", "label": "Topic",
             "position": {"x": 100, "y": 200}, "config": {"text": "Y Combinator"}},
            {"id": "search-1", "type": "tool", "label": "Web Search",
             "position": {"x": 300, "y": 200},
             "config": {"tool_slug": "web_search", "query": "{{input-1.text}}"}},
            {"id": "llm-1", "type": "llm", "label": "Summarise",
             "position": {"x": 500, "y": 200},
             "config": {"system_prompt": "Summarise these search results.",
                        "prompt": "{{search-1.results}}"}},
            {"id": "output-1", "type": "output", "label": "Output",
             "position": {"x": 700, "y": 200}, "config": {}},
        ],
        edges=[
            {"id": "e1", "source": "input-1", "target": "search-1"},
            {"id": "e2", "source": "search-1", "target": "llm-1"},
            {"id": "e3", "source": "llm-1", "target": "output-1"},
        ],
        entry_node_id="input-1",
        is_public=True,
    )


def _calculator_agent(owner_id: uuid.UUID) -> AgentDefinition:
    return AgentDefinition(
        id=uuid.uuid4(),
        name="Quick Calculator",
        description="Evaluate a math expression via the calculator tool.",
        owner_id=owner_id,
        nodes=[
            {"id": "input-1", "type": "input", "label": "Expression",
             "position": {"x": 100, "y": 200}, "config": {"expression": "2 + 2 * 3"}},
            {"id": "calc-1", "type": "tool", "label": "Calculator",
             "position": {"x": 300, "y": 200},
             "config": {"tool_slug": "calculator", "expression": "{{input-1.expression}}"}},
            {"id": "output-1", "type": "output", "label": "Output",
             "position": {"x": 500, "y": 200}, "config": {}},
        ],
        edges=[
            {"id": "e1", "source": "input-1", "target": "calc-1"},
            {"id": "e2", "source": "calc-1", "target": "output-1"},
        ],
        entry_node_id="input-1",
        is_public=True,
    )


def _writer_agent(owner_id: uuid.UUID) -> AgentDefinition:
    return AgentDefinition(
        id=uuid.uuid4(),
        name="Blog Writer",
        description="Draft a short blog post from a topic and key points.",
        owner_id=owner_id,
        nodes=[
            {"id": "input-1", "type": "input", "label": "Brief",
             "position": {"x": 100, "y": 200},
             "config": {"topic": "How agent platforms beat raw LLMs"}},
            {"id": "llm-1", "type": "llm", "label": "Draft",
             "position": {"x": 350, "y": 200},
             "config": {"system_prompt": "You are a concise tech blogger.",
                        "prompt": "Write a 200-word blog post on: {{input-1.topic}}",
                        "temperature": 0.8, "max_tokens": 400}},
            {"id": "output-1", "type": "output", "label": "Post",
             "position": {"x": 600, "y": 200}, "config": {}},
        ],
        edges=[
            {"id": "e1", "source": "input-1", "target": "llm-1"},
            {"id": "e2", "source": "llm-1", "target": "output-1"},
        ],
        entry_node_id="input-1",
        is_public=True,
    )


def _reviewer_agent(owner_id: uuid.UUID) -> AgentDefinition:
    return AgentDefinition(
        id=uuid.uuid4(),
        name="Code Reviewer",
        description="Critique a code snippet and suggest concrete improvements.",
        owner_id=owner_id,
        nodes=[
            {"id": "input-1", "type": "input", "label": "Snippet",
             "position": {"x": 100, "y": 200},
             "config": {"code": "def add(a,b):\n  return a+b"}},
            {"id": "llm-1", "type": "llm", "label": "Review",
             "position": {"x": 350, "y": 200},
             "config": {"system_prompt": "You are a strict senior engineer. Output bullet points.",
                        "prompt": "Review this code:\n{{input-1.code}}",
                        "temperature": 0.3, "max_tokens": 300}},
            {"id": "output-1", "type": "output", "label": "Review",
             "position": {"x": 600, "y": 200}, "config": {}},
        ],
        entry_node_id="input-1",
        is_public=True,
    )


def _fetcher_agent(owner_id: uuid.UUID) -> AgentDefinition:
    return AgentDefinition(
        id=uuid.uuid4(),
        name="HTTP Fetcher",
        description="Call an HTTP endpoint and summarise the JSON response.",
        owner_id=owner_id,
        nodes=[
            {"id": "input-1", "type": "input", "label": "URL",
             "position": {"x": 100, "y": 200},
             "config": {"url": "https://api.github.com/repos/dclawstack/dclaw-agent"}},
            {"id": "http-1", "type": "tool", "label": "HTTP",
             "position": {"x": 350, "y": 200},
             "config": {"tool_slug": "http_call", "method": "GET", "url": "{{input-1.url}}"}},
            {"id": "llm-1", "type": "llm", "label": "Summarise",
             "position": {"x": 600, "y": 200},
             "config": {"system_prompt": "Summarise the JSON in one paragraph.",
                        "prompt": "{{http-1.body}}"}},
            {"id": "output-1", "type": "output", "label": "Output",
             "position": {"x": 850, "y": 200}, "config": {}},
        ],
        edges=[
            {"id": "e1", "source": "input-1", "target": "http-1"},
            {"id": "e2", "source": "http-1", "target": "llm-1"},
            {"id": "e3", "source": "llm-1", "target": "output-1"},
        ],
        entry_node_id="input-1",
        is_public=True,
    )


def _demo_runs_for(agent: AgentDefinition) -> list[AgentRun]:
    """Build a couple of completed AgentRun + StepLog records per agent.

    Uses backdated timestamps so the /runs page shows a realistic history.
    """
    now = datetime.now(timezone.utc)
    runs: list[AgentRun] = []
    samples = [
        {"offset_min": 5, "duration_ms": 1240, "status": "completed"},
        {"offset_min": 90, "duration_ms": 870, "status": "completed"},
    ]
    for i, s in enumerate(samples):
        started = now - timedelta(minutes=s["offset_min"])
        completed = started + timedelta(milliseconds=s["duration_ms"])
        run = AgentRun(
            id=uuid.uuid4(),
            agent_id=agent.id,
            agent_version=agent.version,
            status=s["status"],
            started_at=started,
            completed_at=completed,
            duration_ms=s["duration_ms"],
            step_count=len(agent.nodes),
            input={"demo": True, "iteration": i + 1},
            output={"summary": f"{agent.name} run #{i + 1} finished ok."},
        )
        steps: list[StepLog] = []
        for n, node in enumerate(agent.nodes):
            step_started = started + timedelta(milliseconds=n * 200)
            step_completed = step_started + timedelta(milliseconds=180)
            steps.append(
                StepLog(
                    id=uuid.uuid4(),
                    run_id=run.id,
                    step_number=n + 1,
                    node_id=node["id"],
                    node_type=node["type"],
                    status="completed",
                    started_at=step_started,
                    completed_at=step_completed,
                    input={"demo": True},
                    output={"node": node["id"], "ok": True},
                )
            )
        run.steps = steps
        runs.append(run)
    return runs


def _demo_team_runs(team: AgentTeam) -> list[TeamRun]:
    now = datetime.now(timezone.utc)
    started = now - timedelta(minutes=20)
    completed = started + timedelta(seconds=4)
    return [
        TeamRun(
            id=uuid.uuid4(),
            team_id=team.id,
            status="completed",
            input={"topic": "demo"},
            output={"final": f"{team.name} completed successfully."},
            step_outputs={
                str(step["agent_id"]): {"ok": True, "role": step["role"]}
                for step in team.steps
            },
            logs=[
                {"role": step["role"], "agent_id": step["agent_id"], "status": "ok"}
                for step in team.steps
            ],
            started_at=started,
            completed_at=completed,
            duration_ms=4000,
        )
    ]


def _demo_memories() -> list[Memory]:
    items: list[dict[str, Any]] = [
        {"key": "user_likes_dark_mode", "content": "User prefers dark mode in all UIs.",
         "memory_type": "preference", "importance": 0.8},
        {"key": "user_works_eastern", "content": "User is in US-Eastern timezone.",
         "memory_type": "preference", "importance": 0.7},
        {"key": "preferred_llm", "content": "User prefers llama3 over GPT for cost reasons.",
         "memory_type": "preference", "importance": 0.6},
        {"key": "last_research_topic", "content": "Y Combinator W26 RFS",
         "memory_type": "episodic", "importance": 0.5},
        {"key": "last_calc_query", "content": "Asked for compound interest at 7% over 30 years.",
         "memory_type": "episodic", "importance": 0.3},
        {"key": "model_default", "content": "Default LLM is llama3 via Ollama; fallback to OpenRouter.",
         "memory_type": "semantic", "importance": 0.9},
        {"key": "marketplace_winner", "content": "Most-installed agent: Quick Calculator.",
         "memory_type": "semantic", "importance": 0.4},
        {"key": "team_pattern", "content": "Sequential teams are the most common workflow type.",
         "memory_type": "semantic", "importance": 0.5},
    ]
    return [
        Memory(scope=DEMO_MEMORY_SCOPE, key=i["key"], content=i["content"],
               memory_type=i["memory_type"], importance=i["importance"])
        for i in items
    ]


# ---------------------------------------------------------------- helpers

async def _get_or_create_demo_user(session: AsyncSession) -> User:
    result = await session.execute(select(User).where(User.email == DEMO_EMAIL))
    existing = result.scalar_one_or_none()
    if existing:
        return existing
    user = User(
        email=DEMO_EMAIL,
        display_name=DEMO_DISPLAY,
        password_hash=hash_password(DEMO_PASSWORD),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


# ---------------------------------------------------------------- endpoints

@router.post("/seed")
async def seed_demo(session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    _require_demo_enabled()
    user = await _get_or_create_demo_user(session)

    existing = await session.execute(
        select(AgentDefinition).where(AgentDefinition.owner_id == user.id)
    )
    if existing.scalars().first():
        return {
            "status": "already_seeded",
            "demo_email": DEMO_EMAIL,
            "user": {
                "id": str(user.id),
                "email": user.email,
                "display_name": user.display_name,
                "is_active": user.is_active,
                "created_at": user.created_at.isoformat(),
            },
        }

    agents = [
        _echo_agent(user.id),
        _research_agent(user.id),
        _calculator_agent(user.id),
        _writer_agent(user.id),
        _reviewer_agent(user.id),
        _fetcher_agent(user.id),
    ]
    session.add_all(agents)
    await session.commit()

    echo, research, calc, writer, reviewer, _fetcher = agents

    pipeline = AgentTeam(
        id=uuid.uuid4(),
        name=f"{DEMO_TEAM_PREFIX}Research + Math Pipeline",
        description="Run the researcher, then hand the topic to the calculator.",
        workflow_type="sequential",
        steps=[
            {"agent_id": str(research.id), "role": "researcher", "order": 1},
            {"agent_id": str(calc.id), "role": "math", "order": 2},
        ],
    )
    content_team = AgentTeam(
        id=uuid.uuid4(),
        name=f"{DEMO_TEAM_PREFIX}Write + Review",
        description="Draft a blog post, then have a reviewer critique it.",
        workflow_type="sequential",
        steps=[
            {"agent_id": str(writer.id), "role": "writer", "order": 1},
            {"agent_id": str(reviewer.id), "role": "reviewer", "order": 2},
        ],
    )
    session.add_all([pipeline, content_team])

    for m in _demo_memories():
        session.add(m)

    # Fake some marketplace install counts so the marketplace looks alive.
    installs = [
        MarketplaceInstall(agent_id=calc.id, installer_id=uuid.uuid4()),
        MarketplaceInstall(agent_id=calc.id, installer_id=uuid.uuid4()),
        MarketplaceInstall(agent_id=calc.id, installer_id=uuid.uuid4()),
        MarketplaceInstall(agent_id=research.id, installer_id=uuid.uuid4()),
        MarketplaceInstall(agent_id=research.id, installer_id=uuid.uuid4()),
        MarketplaceInstall(agent_id=writer.id, installer_id=uuid.uuid4()),
        MarketplaceInstall(agent_id=echo.id, installer_id=uuid.uuid4()),
    ]
    session.add_all(installs)

    # Backdated run history so /runs and team detail pages show real content.
    runs: list[AgentRun] = []
    for a in (echo, calc, research, writer):
        runs.extend(_demo_runs_for(a))
    session.add_all(runs)
    team_runs = _demo_team_runs(pipeline) + _demo_team_runs(content_team)
    session.add_all(team_runs)

    await session.commit()

    # Do NOT return the demo password or a real access token in the response body:
    # it leaks into logs/history and acts as a known-account backdoor. Callers
    # authenticate via the normal /auth/login flow using the documented demo creds.
    return {
        "status": "seeded",
        "demo_email": DEMO_EMAIL,
        "agents": len(agents),
        "teams": 2,
        "memories": len(_demo_memories()),
        "installs": len(installs),
        "runs": len(runs),
        "team_runs": len(team_runs),
        "user": {
            "id": str(user.id),
            "email": user.email,
            "display_name": user.display_name,
            "is_active": user.is_active,
            "created_at": user.created_at.isoformat(),
        },
    }


@router.post("/clear")
async def clear_demo(session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    _require_demo_enabled()
    user_row = await session.execute(select(User).where(User.email == DEMO_EMAIL))
    user = user_row.scalar_one_or_none()

    deleted_agents = 0
    deleted_runs = 0
    deleted_steps = 0
    deleted_team_runs = 0

    if user:
        agent_rows = await session.execute(
            select(AgentDefinition.id).where(AgentDefinition.owner_id == user.id)
        )
        agent_ids = [r[0] for r in agent_rows.all()]
        if agent_ids:
            run_rows = await session.execute(
                select(AgentRun.id).where(AgentRun.agent_id.in_(agent_ids))
            )
            run_ids = [r[0] for r in run_rows.all()]
            if run_ids:
                steps_res = await session.execute(
                    delete(StepLog).where(StepLog.run_id.in_(run_ids))
                )
                deleted_steps = steps_res.rowcount or 0
                runs_res = await session.execute(
                    delete(AgentRun).where(AgentRun.id.in_(run_ids))
                )
                deleted_runs = runs_res.rowcount or 0
            agents_res = await session.execute(
                delete(AgentDefinition).where(AgentDefinition.id.in_(agent_ids))
            )
            deleted_agents = agents_res.rowcount or 0

    team_rows = await session.execute(
        select(AgentTeam.id).where(AgentTeam.name.like(f"{DEMO_TEAM_PREFIX}%"))
    )
    team_ids = [r[0] for r in team_rows.all()]
    deleted_teams = 0
    if team_ids:
        tr_res = await session.execute(
            delete(TeamRun).where(TeamRun.team_id.in_(team_ids))
        )
        deleted_team_runs = tr_res.rowcount or 0
        t_res = await session.execute(
            delete(AgentTeam).where(AgentTeam.id.in_(team_ids))
        )
        deleted_teams = t_res.rowcount or 0

    mem_res = await session.execute(
        delete(Memory).where(Memory.scope == DEMO_MEMORY_SCOPE)
    )
    deleted_memories = mem_res.rowcount or 0

    deleted_user = 0
    if user:
        await session.execute(delete(User).where(User.id == user.id))
        deleted_user = 1

    await session.commit()

    return {
        "status": "cleared",
        "agents": deleted_agents,
        "runs": deleted_runs,
        "step_logs": deleted_steps,
        "teams": deleted_teams,
        "team_runs": deleted_team_runs,
        "memories": deleted_memories,
        "user": deleted_user,
    }
