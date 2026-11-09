import React, { useState, useEffect } from 'react';
import { Typography, Row, Col, Card, Table, Progress, Skeleton, List, Button, Empty, Space, Select } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import projectService from '../services/project.service';
import taskService from '../services/task.service';
import authService from '../services/auth.service';
import dayjs from 'dayjs';
import PageHeader from '../components/ui/PageHeader';
import { StatusBadge, RoleBadge } from '../components/ui/StatusBadge';

const { Text } = Typography;

// Clean SVG Stacked Column Chart (Solid crisp bars, no glossy gradients)
const StackedBarChart = ({ data, t }) => {
  const [activeTooltip, setActiveTooltip] = useState(null);
  const width = 700;
  const height = 310;
  const paddingLeft = 44;
  const paddingRight = 24;
  const paddingTop = 24;
  const paddingBottom = 48;

  if (!data || data.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 240 }}>
        <Empty description={t('tasks.noActivities')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  const N = data.length;
  let maxVal = 5;
  data.forEach((item) => {
    const total = item.NEW + item.IN_PROGRESS + item.CLOSED;
    if (total > maxVal) maxVal = total;
  });
  maxVal = Math.ceil(maxVal / 5) * 5;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const getX = (index) => {
    if (N <= 1) return paddingLeft + chartWidth / 2;
    const step = chartWidth / N;
    return paddingLeft + index * step + step / 2;
  };

  const getY = (val) => height - paddingBottom - (val / maxVal) * chartHeight;
  const getBarHeight = (val) => (val / maxVal) * chartHeight;

  const yTicks = [0, 1, 2, 3, 4, 5].map((i) => (maxVal / 5) * i);
  const barWidth = Math.min((chartWidth / N) * 0.42, 38);

  return (
    <div style={{ width: '100%', position: 'relative' }}>
      {/* Legend */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 16, marginBottom: 12 }}>
        <Space size={6}>
          <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: '#94a3b8' }} />
          <Text style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('status.NEW')}</Text>
        </Space>
        <Space size={6}>
          <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: '#f59e0b' }} />
          <Text style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('status.IN_PROGRESS')}</Text>
        </Space>
        <Space size={6}>
          <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: '#10b981' }} />
          <Text style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('status.CLOSED')}</Text>
        </Space>
      </div>

      {activeTooltip && (
        <div
          style={{
            position: 'absolute',
            left: `${activeTooltip.x}px`,
            top: `${activeTooltip.y}px`,
            transform: 'translate(-50%, -105%)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 6,
            padding: '8px 12px',
            boxShadow: 'var(--shadow-md)',
            pointerEvents: 'none',
            zIndex: 10,
            minWidth: 150,
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 4, paddingBottom: 4, borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            {activeTooltip.projectName}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t('status.NEW')}:</span>
            <strong style={{ fontFamily: 'var(--font-mono)' }}>{activeTooltip.NEW}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t('status.IN_PROGRESS')}:</span>
            <strong style={{ fontFamily: 'var(--font-mono)' }}>{activeTooltip.IN_PROGRESS}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t('status.CLOSED')}:</span>
            <strong style={{ fontFamily: 'var(--font-mono)' }}>{activeTooltip.CLOSED}</strong>
          </div>
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="280px" style={{ overflow: 'visible' }}>
        {yTicks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line
                x1={paddingLeft}
                y1={y}
                x2={width - paddingRight}
                y2={y}
                stroke="var(--border-default)"
                strokeDasharray={idx === 0 ? '0' : '3 3'}
                strokeWidth={1}
              />
              <text x={paddingLeft - 10} y={y + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)" fontFamily="var(--font-mono)">
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        {data.map((item, idx) => {
          const centerX = getX(idx);
          const xPos = centerX - barWidth / 2;

          const hClosed = getBarHeight(item.CLOSED);
          const hInProgress = getBarHeight(item.IN_PROGRESS);
          const hNew = getBarHeight(item.NEW);

          const yClosed = height - paddingBottom - hClosed;
          const yInProgress = yClosed - hInProgress;
          const yNew = yInProgress - hNew;

          return (
            <g key={idx}>
              {item.CLOSED > 0 && (
                <rect x={xPos} y={yClosed} width={barWidth} height={hClosed} fill="#10b981" />
              )}
              {item.IN_PROGRESS > 0 && (
                <rect x={xPos} y={yInProgress} width={barWidth} height={hInProgress} fill="#f59e0b" />
              )}
              {item.NEW > 0 && (
                <rect x={xPos} y={yNew} width={barWidth} height={hNew} fill="#94a3b8" />
              )}

              <rect
                x={xPos - 10}
                y={paddingTop}
                width={barWidth + 20}
                height={chartHeight}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseMove={(e) => {
                  const containerRect = e.currentTarget.ownerSVGElement.parentElement.getBoundingClientRect();
                  setActiveTooltip({
                    x: e.clientX - containerRect.left,
                    y: e.clientY - containerRect.top,
                    projectName: item.projectName,
                    NEW: item.NEW,
                    IN_PROGRESS: item.IN_PROGRESS,
                    CLOSED: item.CLOSED,
                  });
                }}
                onMouseLeave={() => setActiveTooltip(null)}
              />

              <text
                x={centerX}
                y={height - paddingBottom + 20}
                textAnchor="middle"
                fontSize="11"
                fill="var(--text-secondary)"
                fontWeight="500"
              >
                {item.projectName.length > 14 ? item.projectName.substring(0, 12) + '…' : item.projectName}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const DonutChart = ({ data, t }) => {
  let totalNew = 0;
  let totalInProgress = 0;
  let totalClosed = 0;

  data.forEach((item) => {
    totalNew += item.NEW || 0;
    totalInProgress += item.IN_PROGRESS || 0;
    totalClosed += item.CLOSED || 0;
  });

  const totalTasks = totalNew + totalInProgress + totalClosed;

  if (totalTasks === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 240 }}>
        <Empty description={t('tasks.noActivities')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  const segments = [
    { label: t('status.NEW'), value: totalNew, color: '#94a3b8' },
    { label: t('status.IN_PROGRESS'), value: totalInProgress, color: '#f59e0b' },
    { label: t('status.CLOSED'), value: totalClosed, color: '#10b981' },
  ].filter((s) => s.value > 0);

  const size = 210;
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  let currentOffset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 36, flexWrap: 'wrap', padding: '12px 0' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={center} cy={center} r={radius} fill="transparent" stroke="var(--bg-subtle)" strokeWidth="18" />
          {segments.map((seg, idx) => {
            const percentage = seg.value / totalTasks;
            const strokeDasharray = `${percentage * circumference} ${circumference}`;
            const strokeDashoffset = currentOffset;
            currentOffset -= percentage * circumference;

            return (
              <circle
                key={idx}
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
              />
            );
          })}
        </svg>
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 24, fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', lineHeight: 1.1 }}>
            {totalTasks}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{t('dashboard.totalTasks')}</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 170 }}>
        {segments.map((seg, idx) => {
          const pct = ((seg.value / totalTasks) * 100).toFixed(0);
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, fontSize: 13 }}>
              <Space size={8}>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: seg.color }} />
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{seg.label}</span>
              </Space>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {seg.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Member Workload Horizontal Bar List
const WorkloadChart = ({ tasks, projects, t }) => {
  const memberMap = {};
  projects.forEach((proj) => {
    if (!proj.members) return;
    proj.members.forEach((m) => {
      if (m.role === 'ROLE_ADMIN') return;
      if (!memberMap[m.id]) {
        memberMap[m.id] = { id: m.id, name: m.fullName, role: m.role, NEW: 0, IN_PROGRESS: 0 };
      }
    });
  });

  tasks.forEach((task) => {
    if (!task.assignee || task.status === 'CLOSED' || task.status === 'CANCELLED') return;
    const key = task.assignee.id;
    if (!memberMap[key]) {
      memberMap[key] = { id: key, name: task.assignee.fullName, role: null, NEW: 0, IN_PROGRESS: 0 };
    }
    if (task.status === 'NEW') memberMap[key].NEW++;
    if (task.status === 'IN_PROGRESS') memberMap[key].IN_PROGRESS++;
  });

  const roleOrder = { ROLE_HEAD: 0, ROLE_MANAGER: 1, ROLE_EMPLOYEE: 2 };
  const data = Object.values(memberMap)
    .map((d) => ({ ...d, total: d.NEW + d.IN_PROGRESS }))
    .sort((a, b) => {
      const ra = roleOrder[a.role] ?? 99;
      const rb = roleOrder[b.role] ?? 99;
      if (ra !== rb) return ra - rb;
      return b.total - a.total;
    })
    .slice(0, 12);

  if (data.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 180 }}>
        <Empty description={t('tasks.noActivities')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  const HIGH_LOAD = 5;
  const maxVal = Math.max(...data.map((d) => d.total), HIGH_LOAD + 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {data.map((member) => {
        const isOverloaded = member.total >= HIGH_LOAD;
        const newPct = (member.NEW / maxVal) * 100;
        const ipPct = (member.IN_PROGRESS / maxVal) * 100;

        return (
          <div
            key={member.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '170px 1fr 48px',
              alignItems: 'center',
              gap: 12,
              fontSize: 13,
            }}
          >
            <div
              style={{
                fontWeight: 500,
                color: isOverloaded ? 'var(--status-danger)' : 'var(--text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={member.name}
            >
              {member.name}
            </div>

            <div
              style={{
                height: 20,
                background: 'var(--bg-subtle)',
                borderRadius: 4,
                overflow: 'hidden',
                display: 'flex',
              }}
            >
              {member.NEW > 0 && (
                <div
                  style={{
                    width: `${newPct}%`,
                    background: isOverloaded ? '#dc2626' : '#94a3b8',
                    height: '100%',
                  }}
                  title={`${t('status.NEW')}: ${member.NEW}`}
                />
              )}
              {member.IN_PROGRESS > 0 && (
                <div
                  style={{
                    width: `${ipPct}%`,
                    background: isOverloaded ? '#f87171' : '#f59e0b',
                    height: '100%',
                  }}
                  title={`${t('status.IN_PROGRESS')}: ${member.IN_PROGRESS}`}
                />
              )}
            </div>

            <div
              style={{
                textAlign: 'right',
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                fontWeight: 600,
                color: isOverloaded ? 'var(--status-danger)' : 'var(--text-secondary)',
              }}
            >
              {member.total}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const DashboardPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterLimit, setFilterLimit] = useState('top5');

  const currentUser = authService.getCurrentUser();
  const isHead = currentUser?.role === 'ROLE_HEAD';
  const isManager = currentUser?.role === 'ROLE_MANAGER';
  const isEmployee = currentUser?.role === 'ROLE_EMPLOYEE';

  useEffect(() => {
    const user = authService.getCurrentUser();
    if (user?.role === 'ROLE_ADMIN') {
      navigate('/users', { replace: true });
      return;
    }

    const loadDashboardData = async () => {
      setLoading(true);
      try {
        const [projRes, taskRes] = await Promise.all([
          projectService.getAllProjects(),
          taskService.getAllTasks(),
        ]);
        setProjects(projRes.data);
        setTasks(taskRes.data);
      } catch (err) {
        console.error('Could not load dashboard data', err);
      } finally {
        setLoading(false);
      }
    };
    loadDashboardData();
  }, [navigate]);

  if (loading) {
    return (
      <div style={{ padding: 'var(--space-4)' }}>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  const assignedTasks = tasks.filter((t) => t.assignee?.id === currentUser?.id);
  const activeProjects = projects.filter((p) => p.status === 'ACTIVE');
  const completedProjects = projects.filter((p) => p.status === 'COMPLETED');
  const openTasksCount = tasks.filter((t) => t.status === 'NEW' || t.status === 'IN_PROGRESS').length;
  const closedTasksCount = tasks.filter((t) => t.status === 'CLOSED').length;

  const getFilteredChartData = (activeProjs) => {
    const rawData = activeProjs.map((proj) => {
      const projTasks = tasks.filter((t) => t.project?.id === proj.id);
      const newCount = projTasks.filter((t) => t.status === 'NEW').length;
      const inProgressCount = projTasks.filter((t) => t.status === 'IN_PROGRESS').length;
      const closedCount = projTasks.filter((t) => t.status === 'CLOSED').length;
      return {
        projectName: proj.name,
        NEW: newCount,
        IN_PROGRESS: inProgressCount,
        CLOSED: closedCount,
        total: newCount + inProgressCount + closedCount,
      };
    });

    if (filterLimit === 'top5') {
      return [...rawData].sort((a, b) => b.total - a.total).slice(0, 5);
    }
    return rawData;
  };

  const taskColumns = [
    {
      title: t('tasks.name'),
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <a
          onClick={() => navigate(`/tasks/edit/${record.id}`)}
          style={{ fontWeight: 500, color: 'var(--text-primary)', cursor: 'pointer' }}
        >
          {text}
        </a>
      ),
    },
    {
      title: t('tasks.project'),
      dataIndex: ['project', 'name'],
      key: 'project',
      render: (val) => <span style={{ color: 'var(--text-secondary)' }}>{val || '—'}</span>,
    },
    {
      title: t('tasks.progress'),
      key: 'progress',
      width: 150,
      render: (_, record) => (
        <Progress percent={record.progress || 0} size="small" status={record.status === 'CLOSED' ? 'normal' : 'active'} />
      ),
    },
    {
      title: t('tasks.status'),
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status) => <StatusBadge status={status} />,
    },
    {
      title: '',
      key: 'action',
      width: 90,
      align: 'right',
      render: (_, record) => (
        <Button
          size="small"
          className="row-action-btn"
          onClick={() => navigate(`/tasks/edit/${record.id}`)}
        >
          {t('common.edit')} <ArrowRightOutlined style={{ fontSize: 10 }} />
        </Button>
      ),
    },
  ];

  // Clean KPI Row shared by Head & Manager
  const renderKpiRow = () => (
    <Row gutter={[16, 16]}>
      <Col xs={12} sm={6}>
        <div className="kpi-card">
          <span className="kpi-label">{t('dashboard.activeProjects')}</span>
          <span className="kpi-value">{activeProjects.length}</span>
        </div>
      </Col>
      <Col xs={12} sm={6}>
        <div className="kpi-card">
          <span className="kpi-label">{t('dashboard.completedProjects')}</span>
          <span className="kpi-value">{completedProjects.length}</span>
        </div>
      </Col>
      <Col xs={12} sm={6}>
        <div className="kpi-card">
          <span className="kpi-label">{t('dashboard.openTasks', 'Công việc đang mở')}</span>
          <span className="kpi-value">{openTasksCount}</span>
        </div>
      </Col>
      <Col xs={12} sm={6}>
        <div className="kpi-card">
          <span className="kpi-label">{t('dashboard.completedTasks', 'Công việc đã đóng')}</span>
          <span className="kpi-value">{closedTasksCount}</span>
        </div>
      </Col>
    </Row>
  );

  // 1. HEAD Dashboard View
  const renderHeadDashboard = () => (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      {renderKpiRow()}

      <Card
        title={t('dashboard.taskTrend')}
        extra={
          activeProjects.length > 5 && (
            <Select
              defaultValue="top5"
              size="small"
              style={{ width: 180 }}
              onChange={(val) => setFilterLimit(val)}
            >
              <Select.Option value="top5">{t('dashboard.top5Projects')}</Select.Option>
              <Select.Option value="all">
                {t('dashboard.allProjects')} ({activeProjects.length})
              </Select.Option>
            </Select>
          )
        }
      >
        <StackedBarChart data={getFilteredChartData(activeProjects)} t={t} />
      </Card>

      <Card title={t('dashboard.assignedTasks')} styles={{ body: { padding: 0 } }}>
        <Table
          columns={taskColumns}
          dataSource={assignedTasks}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          style={{ border: 'none' }}
          locale={{ emptyText: t('dashboard.noAssignedTasks') }}
        />
      </Card>
    </Space>
  );

  // 2. MANAGER Dashboard View
  const renderManagerDashboard = () => (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      {renderKpiRow()}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card title={t('dashboard.activeProjectsList')} style={{ height: '100%' }}>
            <List
              size="small"
              dataSource={activeProjects}
              locale={{ emptyText: t('tasks.noActivities') }}
              renderItem={(proj) => (
                <List.Item style={{ padding: '10px 4px' }}>
                  <List.Item.Meta
                    title={<span style={{ fontWeight: 500, fontSize: 13 }}>{proj.name}</span>}
                    description={
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {proj.description || '—'}
                      </span>
                    }
                  />
                </List.Item>
              )}
              style={{ maxHeight: 280, overflowY: 'auto' }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          <Card
            title={t('dashboard.taskTrend')}
            style={{ height: '100%' }}
            extra={
              activeProjects.length > 5 && (
                <Select
                  defaultValue="top5"
                  size="small"
                  style={{ width: 180 }}
                  onChange={(val) => setFilterLimit(val)}
                >
                  <Select.Option value="top5">{t('dashboard.top5Projects')}</Select.Option>
                  <Select.Option value="all">
                    {t('dashboard.allProjects')} ({activeProjects.length})
                  </Select.Option>
                </Select>
              )
            }
          >
            <DonutChart data={getFilteredChartData(activeProjects)} t={t} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title={t('dashboard.workloadAnalytics')} style={{ height: '100%' }}>
            <WorkloadChart tasks={tasks} projects={projects} t={t} />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          {(() => {
            const today = dayjs();
            const urgent = tasks
              .filter((task) => {
                if (!task.dueDate || task.status === 'CLOSED' || task.status === 'CANCELLED') return false;
                return dayjs(task.dueDate).diff(today, 'day') <= 3;
              })
              .sort((a, b) => dayjs(a.dueDate).diff(dayjs(b.dueDate)));

            return (
              <Card title={`${t('dashboard.urgentDeadlines')} (${urgent.length})`} style={{ height: '100%' }}>
                {urgent.length === 0 ? (
                  <Empty description="Không có công việc quá hạn" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {urgent.slice(0, 6).map((task) => {
                      const daysLeft = dayjs(task.dueDate).diff(today, 'day');
                      const isOverdue = daysLeft < 0;
                      const label = isOverdue
                        ? t('dashboard.overdueDays', { days: Math.abs(daysLeft) })
                        : daysLeft === 0
                        ? t('dashboard.dueToday')
                        : t('dashboard.dueInDays', { days: daysLeft });
                      return (
                        <div
                          key={task.id}
                          onClick={() => navigate(`/tasks/edit/${task.id}`)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            background: 'var(--bg-subtle)',
                            borderRadius: 6,
                            border: '1px solid var(--border-default)',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 500, fontSize: 13, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {task.title}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {task.project?.name} · {task.assignee?.fullName || t('tasks.unassigned')}
                            </div>
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              fontFamily: 'var(--font-mono)',
                              color: isOverdue ? 'var(--status-danger)' : 'var(--status-warning)',
                              flexShrink: 0,
                              marginLeft: 12,
                            }}
                          >
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })()}
        </Col>
      </Row>

      <Card title={t('dashboard.assignedTasks')} styles={{ body: { padding: 0 } }}>
        <Table
          columns={taskColumns}
          dataSource={assignedTasks}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          style={{ border: 'none' }}
          locale={{ emptyText: t('dashboard.noAssignedTasks') }}
        />
      </Card>
    </Space>
  );

  // 3. EMPLOYEE Dashboard View
  const renderEmployeeDashboard = () => (
    <Card title={t('dashboard.assignedTasks')} styles={{ body: { padding: 0 } }}>
      <Table
        columns={taskColumns}
        dataSource={assignedTasks}
        rowKey="id"
        pagination={{ pageSize: 8 }}
        style={{ border: 'none' }}
        locale={{ emptyText: t('dashboard.noAssignedTasks') }}
      />
    </Card>
  );

  return (
    <section aria-label={t('dashboard.title')}>
      <PageHeader
        title={t('dashboard.title')}
        subtitle={`${currentUser?.fullName} — Theo dõi tiến độ dự án và công việc`}
        badge={currentUser?.role && <RoleBadge role={currentUser.role} />}
      />

      {isHead && renderHeadDashboard()}
      {isManager && renderManagerDashboard()}
      {isEmployee && renderEmployeeDashboard()}
    </section>
  );
};

export default DashboardPage;
