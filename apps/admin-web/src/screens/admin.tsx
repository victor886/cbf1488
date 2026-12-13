import { useEffect, useMemo, useState } from "react";
import { Avatar, Button } from "heroui-native";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import { api, assetUrl, clearSession, getSession, saveSession, type Match, type Member, type Session, type PendingBinding } from "../api";
import { MessageState } from "../components/shared";
import { CreateMatchScreen } from "./create-match";
import "./admin.css";

type AdminTab = "matches" | "members" | "charges";
const sections: Array<{ key: AdminTab; label: string; icon: string }> = [
  { key: "matches", label: "比赛管理", icon: "/static/icons/calendar.svg" },
  { key: "members", label: "队员管理", icon: "/static/icons/persons.svg" },
  { key: "charges", label: "充值记录", icon: "/static/icons/profile-receipt.svg" },
];

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(getSession());
  const [tab, setTab] = useState<AdminTab>("matches");
  const [matches, setMatches] = useState<Match[]>([]);
  const [bindings, setBindings] = useState<PendingBinding[]>([]);
  const [bindingBusy, setBindingBusy] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [charges, setCharges] = useState<Array<{ id: string; amount: number; date: string; note: string; memberName: string }>>([]);
  const [error, setError] = useState("");
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const demoMode = process.env.EXPO_PUBLIC_DEMO_MODE !== "false" && process.env.NODE_ENV !== "production";
  const isAdmin = session?.user.role === "admin";
  const visibleMatches = useMemo(() => matches.filter((item) => `${item.title} ${item.location}`.toLowerCase().includes(query.toLowerCase())), [matches, query]);
  const visibleMembers = useMemo(() => members.filter((item) => `${item.name} ${item.number} ${item.position}`.toLowerCase().includes(query.toLowerCase())), [members, query]);
  const visibleCharges = useMemo(() => charges.filter((item) => `${item.memberName} ${item.date} ${item.note}`.toLowerCase().includes(query.toLowerCase())), [charges, query]);

  const refresh = () => {
    setError("");
    if (tab === "members") api.pendingBindings().then(setBindings).catch((reason: Error) => setError(reason.message));
    const results = tab === "matches" ? api.matches("all") : tab === "members" ? api.members() : api.charges();
    results.then((value) => {
      if (tab === "matches") setMatches(value as Match[]);
      if (tab === "members") setMembers(value as Member[]);
      if (tab === "charges") setCharges(value as typeof charges);
    }).catch((reason: Error) => setError(reason.message));
  };
  useEffect(() => { if (isAdmin) refresh(); }, [tab, isAdmin]);

  async function confirmMember(binding: PendingBinding) {
    if (!binding.memberId || bindingBusy) return;
    if (!window.confirm(`确认已核实 ${binding.phone} 的身份，并绑定队员「${binding.memberName}」？确认后可报名。`)) return;
    setBindingBusy(binding.accountId);
    try { await api.confirmBinding(binding.accountId, binding.memberId); refresh(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBindingBusy(null); }
  }

  async function signInAsAdmin() {
    setBusy(true);
    setError("");
    try {
      const result = await api.demoLogin("admin");
      saveSession(result);
      setSession(result);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (create) return <CreateMatchScreen onBack={() => setCreate(false)} onCreated={() => { setCreate(false); refresh(); }} />;

  if (!isAdmin) {
    return (
      <View className="admin-shell admin-login-shell">
        <View className="admin-login-brand">
          <View className="admin-brand-mark"><Text className="admin-brand-mark-text">CB</Text></View>
          <Text className="admin-brand-name">CBF1488</Text>
          <Text className="admin-brand-caption">篮球活动管理工作台</Text>
          <View className="admin-brand-rule" />
          <Text className="admin-brand-note">比赛、队员和充值记录，统一在这里管理。</Text>
        </View>
        <View className="admin-login-main">
          <View className="admin-login-panel">
            <Text className="admin-eyebrow">ADMIN CONSOLE</Text>
            <Text className="admin-login-title">管理后台</Text>
            <Text className="admin-login-copy">请使用已授权的管理员账号登录</Text>
            <Button isDisabled={busy || !demoMode} variant="primary" onPress={() => { void signInAsAdmin(); }} className="admin-login-button">
              <Button.Label>{busy ? "正在登录…" : "管理员登录"}</Button.Label>
            </Button>
            {!demoMode ? <Text className="admin-login-hint">正式管理员登录尚未配置，请从小程序管理入口进入。</Text> : null}
            {error ? <Text className="admin-error">{error}</Text> : null}
          </View>
          <Text className="admin-login-footer">CBF1488 · 活动与队员管理</Text>
        </View>
      </View>
    );
  }

  const title = sections.find((item) => item.key === tab)?.label || "管理后台";
  return (
    <View className="admin-shell">
      <View className="admin-sidebar">
        <View className="admin-sidebar-brand">
          <View className="admin-brand-mark admin-brand-mark-small"><Text className="admin-brand-mark-text">CB</Text></View>
          <View><Text className="admin-sidebar-name">CBF1488</Text><Text className="admin-sidebar-caption">管理工作台</Text></View>
        </View>
        <Text className="admin-nav-section">工作区</Text>
        <View className="admin-sidebar-nav">
          {sections.map((item) => <Pressable key={item.key} accessibilityRole="button" onPress={() => { setTab(item.key); setQuery(""); }} className={tab === item.key ? "admin-nav-item admin-nav-item-active" : "admin-nav-item"}>
            <Image source={{ uri: item.icon }} className={tab === item.key ? "admin-nav-icon admin-nav-icon-active" : "admin-nav-icon"} /><Text className="admin-nav-label">{item.label}</Text>
          </Pressable>)}
        </View>
        <View className="admin-sidebar-bottom"><Text className="admin-sidebar-foot-label">当前环境</Text><View className="admin-env-row"><View className="admin-env-dot"/><Text className="admin-env-text">CloudBase API</Text></View></View>
      </View>

      <View className="admin-workspace">
        <View className="admin-topbar">
          <Text className="admin-breadcrumb">工作区　/　{title}</Text>
          <Pressable accessibilityRole="button" onPress={() => { clearSession(); setSession(null); }} className="admin-account"><View className="admin-account-avatar"><Text className="admin-account-avatar-text">{session.user.name.slice(0, 1)}</Text></View><Text className="admin-account-name">{session.user.name}</Text><Text className="admin-account-exit">退出</Text></Pressable>
        </View>
        <View className="admin-content">
          <View className="admin-page-heading">
            <View><Text className="admin-page-title">{title}</Text><Text className="admin-page-subtitle">查看和维护 CBF1488 的{tab === "matches" ? "比赛安排" : tab === "members" ? "队员资料" : "队员充值流水"}</Text></View>
            <View className="admin-heading-actions">
              {tab === "matches" ? <Button variant="primary" onPress={() => setCreate(true)} className="admin-create-button"><Button.Label>＋ 新建比赛</Button.Label></Button> : null}
              <Pressable accessibilityRole="button" onPress={refresh} className="admin-refresh-button"><Text className="admin-refresh-icon">↻</Text><Text className="admin-refresh-label">刷新</Text></Pressable>
            </View>
          </View>
          <View className="admin-toolbar">
            <TextInput accessibilityLabel="搜索" value={query} onChangeText={setQuery} placeholder={tab === "matches" ? "搜索比赛名称或地点" : tab === "members" ? "搜索队员姓名、号码或位置" : "搜索队员或备注"} placeholderTextColor="#8998aa" className="admin-search" />
            <Text className="admin-result-count">{tab === "matches" ? visibleMatches.length : tab === "members" ? visibleMembers.length : visibleCharges.length} 条记录</Text>
          </View>

          {error ? <View className="admin-alert"><Text className="admin-alert-text">{error}</Text><Pressable accessibilityRole="button" onPress={refresh}><Text className="admin-alert-action">重新加载</Text></Pressable></View> : null}
          <View className="admin-table-wrap">
            {tab === "matches" ? <>
              <View className="admin-table-head admin-match-grid"><Text className="admin-th">比赛名称</Text><Text className="admin-th">比赛时间</Text><Text className="admin-th">地点</Text><Text className="admin-th">报名人数</Text><Text className="admin-th">状态</Text></View>
              {visibleMatches.map((match) => <View key={match.id} className="admin-table-row admin-match-grid"><View><Text className="admin-primary-cell">{match.title}</Text><Text className="admin-secondary-cell">{match.id.slice(0, 8)}</Text></View><Text className="admin-cell">{formatDate(match.startAt)}</Text><Text className="admin-cell admin-truncate">{match.location}</Text><Text className="admin-cell">{match.registeredCount} / {match.maxPlayers}</Text><StatusPill label={match.status === "live" ? "进行中" : match.status === "completed" ? "已结束" : "未开始"} tone={match.status} /></View>)}
              {!error && !visibleMatches.length ? <EmptyRows query={query} /> : null}
            </> : null}
            {tab === "members" ? <>
              {bindings.length ? <View className="admin-binding-panel"><Text className="admin-primary-cell">待队务确认绑定 · {bindings.length}</Text><Text className="admin-secondary-cell">核实本人身份后确认。未找到唯一队员档案时，请先核对手机号并建档。</Text>{bindings.map(binding => <View key={binding.accountId} className="admin-binding-row"><View><Text className="admin-primary-cell">{binding.phone}</Text><Text className="admin-secondary-cell">{binding.memberName || "未找到可绑定的唯一队员档案"}</Text></View><Button isDisabled={!binding.memberId || !!bindingBusy} onPress={() => confirmMember(binding)}><Button.Label>{bindingBusy === binding.accountId ? "正在确认…" : "确认绑定"}</Button.Label></Button></View>)}</View> : null}
              <View className="admin-table-head admin-member-grid"><Text className="admin-th">队员</Text><Text className="admin-th">号码</Text><Text className="admin-th">位置</Text><Text className="admin-th">出勤场次</Text><Text className="admin-th">场均得分</Text></View>
              {visibleMembers.map((member) => <View key={member.id} className="admin-table-row admin-member-grid"><View className="admin-person-cell"><Avatar size="sm" className="admin-table-avatar">{member.avatar ? <Avatar.Image source={{ uri: assetUrl(member.avatar) }} /> : <Avatar.Fallback>{member.name.slice(0, 1)}</Avatar.Fallback>}</Avatar><View><Text className="admin-primary-cell">{member.name}</Text><Text className="admin-secondary-cell">{member.phone || "队员"}</Text></View></View><Text className="admin-cell">#{member.number}</Text><Text className="admin-cell">{member.position || "—"}</Text><Text className="admin-cell">{member.attendance || 0} 场</Text><Text className="admin-cell">{member.scoreAvg ?? "—"}</Text></View>)}
              {!error && !visibleMembers.length ? <EmptyRows query={query} /> : null}
            </> : null}
            {tab === "charges" ? <>
              <View className="admin-table-head admin-charge-grid"><Text className="admin-th">队员</Text><Text className="admin-th">充值日期</Text><Text className="admin-th">备注</Text><Text className="admin-th">金额</Text></View>
              {visibleCharges.map((charge) => <View key={charge.id} className="admin-table-row admin-charge-grid"><Text className="admin-primary-cell">{charge.memberName}</Text><Text className="admin-cell">{charge.date}</Text><Text className="admin-cell">{charge.note || "充值"}</Text><Text className="admin-amount">¥{Number(charge.amount).toFixed(2)}</Text></View>)}
              {!error && !visibleCharges.length ? <EmptyRows query={query} /> : null}
            </> : null}
          </View>
          <Text className="admin-table-foot">数据来自统一 API　·　管理操作会按当前账号权限校验</Text>
        </View>
      </View>
    </View>
  );
}

function StatusPill({ label, tone }: { label: string; tone: Match["status"] }) {
  return <View className={`admin-status admin-status-${tone}`}><Text className="admin-status-text">{label}</Text></View>;
}

function EmptyRows({ query }: { query: string }) {
  return <View className="admin-empty"><Text className="admin-empty-mark">▤</Text><Text className="admin-empty-title">{query ? "没有匹配的记录" : "暂无数据"}</Text><Text className="admin-empty-copy">{query ? "调整搜索条件后再试。" : "有新记录后会显示在这里。"}</Text></View>;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}
