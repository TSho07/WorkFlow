import React, { useState, useEffect } from 'react';
import { Typography, Row, Col, Card, Statistic, Table, Tag, Progress, Spin, List, Button, Empty, Space, Select } from 'antd';
import { ProjectOutlined, FormOutlined, CheckCircleOutlined, EyeOutlined, AppstoreOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import projectService from '../services/project.service';
import taskService from '../services/task.service';
import authService from '../services/auth.service';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

// Custom SVG Stacked Column Chart with interactive tooltip (React 19 compatible)
const StackedBarChart = ({ data, t }) => {
  const [activeTooltip, setActiveTooltip] = useState(null);
  const width = 700;
  const height = 350;
  const paddingLeft = 50;
  const paddingRight = 40;
  const paddingTop = 40;
  const paddingBottom = 60;

  if (!data || data.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '280px', flexDirection: 'column' }}>
        <Empty description={t('tasks.noActivities')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  const N = data.length;

  // Calibrate max Y axis value using stacked totals
  let maxVal = 5;
  data.forEach(item => {
    const total = item.NEW + item.IN_PROGRESS + item.CLOSED;
    if (total > maxVal) maxVal = total;
  });
  maxVal = Math.ceil(maxVal / 5) * 5;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const getX = (index) => {
    if (N <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + index * (chartWidth / (N - 1));
  };

  const getY = (val) => {
    return height - paddingBottom - (val / maxVal) * chartHeight;
  };

  const getBarHeight = (val) => {
    return (val / maxVal) * chartHeight;
  };

  const yTicks = [];
  for (let i = 0; i <= 5; i++) {
    yTicks.push((maxVal / 5) * i);
  }

  // Adjust column width dynamically to avoid massive boxes
  const barWidth = Math.min((chartWidth / N) * 0.45, 45);

  return (
    <div style={{ width: '100%', position: 'relative', padding: '10px 0' }}>
      {/* Chart Legend */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginBottom: '20px' }}>
        <Space>
          <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '3px', backgroundColor: '#1890ff' }}></span>
          <Text strong style={{ fontSize: '12px' }}>{t('status.NEW')}</Text>
        </Space>
        <Space>
          <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '3px', backgroundColor: '#fa8c16' }}></span>
          <Text strong style={{ fontSize: '12px' }}>{t('status.IN_PROGRESS')}</Text>
        </Space>
        <Space>
          <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '3px', backgroundColor: '#52c41a' }}></span>
          <Text strong style={{ fontSize: '12px' }}>{t('status.CLOSED')}</Text>
        </Space>
      </div>

      {/* Floating Tooltip */}
      {activeTooltip && (
        <div style={{
          position: 'absolute',
          left: `${activeTooltip.x}px`,
          top: `${activeTooltip.y}px`,
          transform: 'translate(-50%, -105%)',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(8px)',
          border: '1px solid #e8e8e8',
          borderRadius: '8px',
          padding: '10px 14px',
          boxShadow: '0 6px 16px rgba(0,0,0,0.08)',
          pointerEvents: 'none',
          zIndex: 10,
          minWidth: '160px',
          transition: 'all 0.1s ease-out'
        }}>
          <div style={{ fontWeight: 'bold', marginBottom: '6px', borderBottom: '1px solid #f0f0f0', paddingBottom: '4px', fontSize: '13px' }}>
            {activeTooltip.projectName}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '12px' }}>
            <span style={{ color: '#1890ff', fontWeight: '500' }}>{t('status.NEW')}:</span>
            <strong>{activeTooltip.NEW}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '12px' }}>
            <span style={{ color: '#fa8c16', fontWeight: '500' }}>{t('status.IN_PROGRESS')}:</span>
            <strong>{activeTooltip.IN_PROGRESS}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '12px' }}>
            <span style={{ color: '#52c41a', fontWeight: '500' }}>{t('status.CLOSED')}:</span>
            <strong>{activeTooltip.CLOSED}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '12px', marginTop: '4px', paddingTop: '4px', borderTop: '1px dashed #f0f0f0' }}>
            <span style={{ color: '#262626', fontWeight: 'bold' }}>{t('dashboard.totalTasks')}:</span>
            <strong>{activeTooltip.NEW + activeTooltip.IN_PROGRESS + activeTooltip.CLOSED}</strong>
          </div>
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="320px" style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="stack-new-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#40a9ff" />
            <stop offset="100%" stopColor="#1890ff" />
          </linearGradient>
          <linearGradient id="stack-inprogress-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffa940" />
            <stop offset="100%" stopColor="#fa8c16" />
          </linearGradient>
          <linearGradient id="stack-closed-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#73d13d" />
            <stop offset="100%" stopColor="#52c41a" />
          </linearGradient>
          <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.08"/>
          </filter>
        </defs>

        {/* Grid lines and Y ticks */}
        {yTicks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line 
                x1={paddingLeft} 
                y1={y} 
                x2={width - paddingRight} 
                y2={y} 
                stroke="#f0f0f0" 
                strokeDasharray={idx === 0 ? "0" : "4 4"} 
                strokeWidth={idx === 0 ? 1.5 : 1}
              />
              <text 
                x={paddingLeft - 12} 
                y={y + 4} 
                textAnchor="end" 
                fontSize="11" 
                fill="#8c8c8c"
              >
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        {/* Projects Stacked Columns */}
        {data.map((item, idx) => {
          const x = getX(idx);
          const xPos = x - barWidth / 2;

          const hClosed = getBarHeight(item.CLOSED);
          const hInProgress = getBarHeight(item.IN_PROGRESS);
          const hNew = getBarHeight(item.NEW);

          const yClosed = height - paddingBottom - hClosed;
          const yInProgress = yClosed - hInProgress;
          const yNew = yInProgress - hNew;

          const totalTasks = item.CLOSED + item.IN_PROGRESS + item.NEW;

          return (
            <g key={idx}>
              {/* Placeholder when there are no tasks inside project */}
              {totalTasks === 0 && (
                <rect
                  x={xPos}
                  y={height - paddingBottom - 10}
                  width={barWidth}
                  height={10}
                  fill="#f5f5f5"
                  stroke="#e8e8e8"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                  rx="2"
                  ry="2"
                />
              )}

              {/* CLOSED slice (bottom) */}
              {item.CLOSED > 0 && (
                <rect 
                  x={xPos} 
                  y={yClosed} 
                  width={barWidth} 
                  height={hClosed} 
                  fill="url(#stack-closed-grad)" 
                  filter="url(#shadow)"
                  rx={totalTasks === item.CLOSED ? "4" : "0"} 
                  ry={totalTasks === item.CLOSED ? "4" : "0"}
                  style={{ transition: 'all 0.3s' }}
                />
              )}

              {/* IN_PROGRESS slice (middle) */}
              {item.IN_PROGRESS > 0 && (
                <rect 
                  x={xPos} 
                  y={yInProgress} 
                  width={barWidth} 
                  height={hInProgress} 
                  fill="url(#stack-inprogress-grad)" 
                  filter="url(#shadow)"
                  rx={totalTasks === item.CLOSED + item.IN_PROGRESS ? "4" : "0"} 
                  ry={totalTasks === item.CLOSED + item.IN_PROGRESS ? "4" : "0"}
                  style={{ transition: 'all 0.3s' }}
                />
              )}

              {/* NEW slice (top) */}
              {item.NEW > 0 && (
                <rect 
                  x={xPos} 
                  y={yNew} 
                  width={barWidth} 
                  height={hNew} 
                  fill="url(#stack-new-grad)" 
                  filter="url(#shadow)"
                  rx="4" 
                  ry="4"
                  style={{ transition: 'all 0.3s' }}
                />
              )}

              {/* Invisible interactive zone for sensitive mouse hover */}
              <rect
                x={xPos - 10}
                y={paddingTop}
                width={barWidth + 20}
                height={chartHeight}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseMove={(e) => {
                  const containerRect = e.currentTarget.ownerSVGElement.parentElement.getBoundingClientRect();
                  const xCoord = e.clientX - containerRect.left;
                  const yCoord = e.clientY - containerRect.top;

                  setActiveTooltip({
                    x: xCoord,
                    y: yCoord,
                    projectName: item.projectName,
                    NEW: item.NEW,
                    IN_PROGRESS: item.IN_PROGRESS,
                    CLOSED: item.CLOSED
                  });
                }}
                onMouseLeave={() => setActiveTooltip(null)}
              />

              {/* Project labels */}
              <text 
                x={x} 
                y={height - paddingBottom + 22} 
                textAnchor="middle" 
                fontSize="11" 
                fill="#595959"
                fontWeight="500"
              >
                {item.projectName.length > 15 ? item.projectName.substring(0, 12) + '...' : item.projectName}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const DonutChart = ({ data, t }) => {
  // Sum up NEW, IN_PROGRESS, CLOSED tasks
  let totalNew = 0;
  let totalInProgress = 0;
  let totalClosed = 0;

  data.forEach(item => {
    totalNew += item.NEW || 0;
    totalInProgress += item.IN_PROGRESS || 0;
    totalClosed += item.CLOSED || 0;
  });

  const totalTasks = totalNew + totalInProgress + totalClosed;

  if (totalTasks === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '280px', flexDirection: 'column' }}>
        <Empty description={t('tasks.noActivities')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  // Define segments
  const segments = [
    { label: t('status.NEW'), value: totalNew, color: '#1890ff' },
    { label: t('status.IN_PROGRESS'), value: totalInProgress, color: '#fa8c16' },
    { label: t('status.CLOSED'), value: totalClosed, color: '#52c41a' }
  ].filter(s => s.value > 0);

  // Math for SVG Donut
  const size = 260;
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let currentOffset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '40px', flexWrap: 'wrap', padding: '10px 0' }}>
      {/* SVG Donut */}
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
          {/* Background circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth="20"
          />
          {/* Segments */}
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
                strokeWidth="20"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                style={{
                  transition: 'all 0.3s ease',
                  cursor: 'pointer'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.setAttribute('stroke-width', '24');
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.setAttribute('stroke-width', '20');
                }}
              />
            );
          })}
        </svg>
        {/* Center Text (Total Tasks) */}
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          pointerEvents: 'none'
        }}>
          <Typography.Title level={2} style={{ margin: 0, fontWeight: 'bold' }}>{totalTasks}</Typography.Title>
          <Typography.Text type="secondary" style={{ fontSize: '12px' }}>{t('dashboard.totalTasks')}</Typography.Text>
        </div>
      </div>

      {/* Legend & Details */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '180px' }}>
        {segments.map((seg, idx) => {
          const pct = ((seg.value / totalTasks) * 100).toFixed(1);
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px' }}>
              <Space>
                <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '3px', backgroundColor: seg.color }}></span>
                <Text strong>{seg.label}</Text>
              </Space>
              <Text type="secondary">{seg.value} ({pct}%)</Text>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Member Workload Bar Chart (SVG, no extra libs)
// Shows ALL project members (Head, Manager, Employee), not just task assignees
const WorkloadChart = ({ tasks, projects, t }) => {
  const [hoveredBar, setHoveredBar] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const containerRef = React.useRef(null);

  // Collect ALL unique members from all projects
  const memberMap = {};
  projects.forEach(proj => {
    if (!proj.members) return;
    proj.members.forEach(m => {
      if (m.role === 'ROLE_ADMIN') return;
      if (!memberMap[m.id]) {
        memberMap[m.id] = { id: m.id, name: m.fullName, role: m.role, NEW: 0, IN_PROGRESS: 0 };
      }
    });
  });

  // Count active tasks per member
  tasks.forEach(task => {
    if (!task.assignee || task.status === 'CLOSED' || task.status === 'CANCELLED') return;
    const key = task.assignee.id;
    if (!memberMap[key]) {
      memberMap[key] = { id: key, name: task.assignee.fullName, role: null, NEW: 0, IN_PROGRESS: 0 };
    }
    if (task.status === 'NEW') memberMap[key].NEW++;
    if (task.status === 'IN_PROGRESS') memberMap[key].IN_PROGRESS++;
  });

  const roleOrder  = { 'ROLE_HEAD': 0, 'ROLE_MANAGER': 1, 'ROLE_EMPLOYEE': 2 };
  const roleColors = { 'ROLE_HEAD': '#7c3aed', 'ROLE_MANAGER': '#0ea5e9', 'ROLE_EMPLOYEE': '#22c55e' };
  const roleLabels = { 'ROLE_HEAD': t('role.head'), 'ROLE_MANAGER': t('role.manager'), 'ROLE_EMPLOYEE': t('role.employee') };

  const data = Object.values(memberMap)
    .map(d => ({ ...d, total: d.NEW + d.IN_PROGRESS }))
    .sort((a, b) => {
      const ra = roleOrder[a.role] ?? 99;
      const rb = roleOrder[b.role] ?? 99;
      if (ra !== rb) return ra - rb;
      return b.total - a.total;
    })
    .slice(0, 15);

  if (data.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '220px', flexDirection: 'column' }}>
        <Empty description={t('tasks.noActivities')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  const HIGH_LOAD     = 5;
  const barHeight     = 34;
  const barGap        = 10;
  const paddingLeft   = 195;
  const paddingRight  = 16;
  const paddingTop    = 12;
  const paddingBottom = 16;
  const svgWidth      = 680;
  const chartWidth    = svgWidth - paddingLeft - paddingRight;
  const svgHeight     = paddingTop + data.length * (barHeight + barGap) - barGap + paddingBottom;
  const maxVal        = Math.max(...data.map(d => d.total), HIGH_LOAD + 1);

  const getBarWidth = (val) => (val / maxVal) * chartWidth;
  const hoveredMember = hoveredBar !== null ? data[hoveredBar] : null;

  return (
    <div ref={containerRef} style={{ width: '100%', position: 'relative' }}>
      {/* Legend row */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        {Object.entries(roleLabels).map(([role, label]) => (
          <Space key={role} size={5}>
            <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: roleColors[role] }} />
            <Text style={{ fontSize: 12, color: roleColors[role], fontWeight: 600 }}>{label}</Text>
          </Space>
        ))}
        <div style={{ width: 1, height: 14, background: '#e2e8f0', margin: '0 4px' }} />
        <Space size={5}>
          <span style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, background: '#94a3b8' }} />
          <Text style={{ fontSize: 12 }}>{t('status.NEW')}</Text>
        </Space>
        <Space size={5}>
          <span style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, background: '#f97316' }} />
          <Text style={{ fontSize: 12 }}>{t('status.IN_PROGRESS')}</Text>
        </Space>
        <Space size={5}>
          <span style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, background: '#ef4444' }} />
          <Text style={{ fontSize: 12 }}>{t('dashboard.overloaded', { count: HIGH_LOAD })}</Text>
        </Space>
      </div>

      {/* Floating HTML tooltip — horizontal layout */}
      {hoveredMember && (
        <div style={{
          position: 'absolute',
          left: tooltipPos.x,
          top: tooltipPos.y - 54,
          transform: 'translateX(-50%)',
          pointerEvents: 'none',
          zIndex: 50,
          background: 'rgba(255,255,255,0.97)',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          padding: '8px 16px',
          boxShadow: '0 6px 20px rgba(0,0,0,0.10)',
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          whiteSpace: 'nowrap',
        }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: roleColors[hoveredMember.role] || '#334155' }}>
            {hoveredMember.name}
          </span>
          <div style={{ width: 1, height: 20, background: '#e2e8f0' }} />
          <Space size={4}>
            <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#94a3b8' }} />
            <Text style={{ fontSize: 12 }}>{t('status.NEW')}: <strong>{hoveredMember.NEW}</strong></Text>
          </Space>
          <Space size={4}>
            <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#f97316' }} />
            <Text style={{ fontSize: 12 }}>{t('status.IN_PROGRESS')}: <strong>{hoveredMember.IN_PROGRESS}</strong></Text>
          </Space>
          <div style={{ width: 1, height: 20, background: '#e2e8f0' }} />
          <Text style={{ fontSize: 12, fontWeight: 700, color: hoveredMember.total >= HIGH_LOAD ? '#ef4444' : '#334155' }}>
            {t('dashboard.total')}: {hoveredMember.total}{hoveredMember.total >= HIGH_LOAD ? ' ⚠' : ''}
          </Text>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} width="100%" style={{ overflow: 'visible', display: 'block' }}>
          {/* Overload warning line */}
          {(() => {
            const wx = paddingLeft + getBarWidth(HIGH_LOAD);
            return (
              <g>
                <line x1={wx} y1={paddingTop} x2={wx} y2={svgHeight - paddingBottom}
                  stroke="#ef4444" strokeDasharray="5 4" strokeWidth="1.5" opacity="0.45" />
                <text x={wx + 3} y={paddingTop + 10} fontSize="9" fill="#ef4444" opacity="0.7">⚠</text>
              </g>
            );
          })()}

          {data.map((member, idx) => {
            const y          = paddingTop + idx * (barHeight + barGap);
            const yMid       = y + barHeight / 2;
            const isOverloaded = member.total >= HIGH_LOAD;
            const isHovered  = hoveredBar === idx;
            const newW       = getBarWidth(member.NEW);
            const ipW        = getBarWidth(member.IN_PROGRESS);
            const roleColor  = roleColors[member.role] || '#94a3b8';
            const roleLabel  = roleLabels[member.role] || '';
            const barColor   = isOverloaded ? '#ef4444'
                              : member.role === 'ROLE_HEAD'     ? '#7c3aed'
                              : member.role === 'ROLE_MANAGER'  ? '#0ea5e9'
                              : '#94a3b8';
            const ipColor    = isOverloaded ? '#fca5a5' : '#f97316';

            return (
              <g key={member.id}
                onMouseEnter={(e) => {
                  if (containerRef.current) {
                    const rect    = containerRef.current.getBoundingClientRect();
                    const svgEl   = e.currentTarget.ownerSVGElement;
                    const svgRect = svgEl.getBoundingClientRect();
                    const cx = (paddingLeft + (newW + ipW) / 2) / svgWidth;
                    const cy = y / svgHeight;
                    setTooltipPos({
                      x: svgRect.left - rect.left + cx * svgRect.width,
                      y: svgRect.top  - rect.top  + cy * svgRect.height,
                    });
                  }
                  setHoveredBar(idx);
                }}
                onMouseLeave={() => setHoveredBar(null)}
                style={{ cursor: 'default' }}
              >

                {/* Member name — right-aligned, colored by role */}
                <text
                  x={paddingLeft - 36}
                  y={yMid + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill={isOverloaded ? '#ef4444' : roleColor}
                  fontWeight={isHovered ? '700' : '600'}
                  style={{ userSelect: 'none' }}
                >
                  {member.name.length > 14 ? member.name.substring(0, 12) + '…' : member.name}
                </text>

                {/* Track */}
                <rect x={paddingLeft} y={y} width={chartWidth} height={barHeight}
                  fill={isHovered ? '#e9f0fb' : '#f1f5f9'} rx="6" ry="6"
                  style={{ transition: 'fill 0.15s' }} />

                {/* NEW bar */}
                {member.NEW > 0 && (
                  <rect x={paddingLeft} y={y} width={newW} height={barHeight}
                    fill={barColor} rx="6" ry="6"
                    opacity={isHovered ? 1 : 0.82}
                    style={{ transition: 'all 0.2s' }} />
                )}

                {/* IN_PROGRESS bar stacked */}
                {member.IN_PROGRESS > 0 && (
                  <rect x={paddingLeft + newW} y={y} width={ipW} height={barHeight}
                    fill={ipColor} rx={member.NEW === 0 ? '6' : '0'} ry={member.NEW === 0 ? '6' : '0'}
                    opacity={isHovered ? 1 : 0.88}
                    style={{ transition: 'all 0.2s' }} />
                )}

                {/* Right cap on IN_PROGRESS */}
                {member.IN_PROGRESS > 0 && ipW > 4 && (
                  <rect x={paddingLeft + newW + ipW - 6} y={y} width={6} height={barHeight}
                    fill={ipColor} rx="6" ry="6"
                    opacity={isHovered ? 1 : 0.88} />
                )}

                {/* No tasks text */}
                {member.total === 0 && (
                  <text x={paddingLeft + 10} y={yMid + 4} fontSize="11" fill="#cbd5e1" fontStyle="italic">
                    {t('dashboard.noTasksInProgress')}
                  </text>
                )}

                {/* Count badge */}
                {member.total > 0 && (
                  <text
                    x={paddingLeft + newW + ipW + 8}
                    y={yMid + 5}
                    fontSize="12"
                    fontWeight="bold"
                    fill={isOverloaded ? '#ef4444' : '#64748b'}
                  >
                    {member.total}{isOverloaded ? ' ⚠' : ''}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

const DashboardPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterLimit, setFilterLimit] = useState('top5'); // Filter state for top projects chart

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
          taskService.getAllTasks()
        ]);
        setProjects(projRes.data);
        setTasks(taskRes.data);
      } catch (err) {
        console.error("Could not load dashboard data", err);
      } finally {
        setLoading(false);
      }
    };
    loadDashboardData();
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <Spin size="large" tip={t('common.loading')} />
      </div>
    );
  }

  // Filter tasks assigned to current user
  const assignedTasks = tasks.filter(t => t.assignee?.id === currentUser?.id);

  // Statistics calculations
  const activeProjects = projects.filter(p => p.status === 'ACTIVE');
  const completedProjects = projects.filter(p => p.status === 'COMPLETED');

  // Map and sort active projects tasks count for stack chart
  const getFilteredChartData = (activeProjs) => {
    const rawData = activeProjs.map(proj => {
      const projTasks = tasks.filter(t => t.project?.id === proj.id);
      const newCount = projTasks.filter(t => t.status === 'NEW').length;
      const inProgressCount = projTasks.filter(t => t.status === 'IN_PROGRESS').length;
      const closedCount = projTasks.filter(t => t.status === 'CLOSED').length;
      const total = newCount + inProgressCount + closedCount;
      return {
        projectName: proj.name,
        NEW: newCount,
        IN_PROGRESS: inProgressCount,
        CLOSED: closedCount,
        total: total
      };
    });

    if (filterLimit === 'top5') {
      return [...rawData].sort((a, b) => b.total - a.total).slice(0, 5);
    }
    return rawData;
  };

  // Task list columns for rendering
  const taskColumns = [
    {
      title: t('tasks.name'),
      dataIndex: 'title',
      key: 'title',
      render: (text) => <strong>{text}</strong>
    },
    {
      title: t('tasks.project'),
      dataIndex: ['project', 'name'],
      key: 'project'
    },
    {
      title: t('tasks.progress'),
      key: 'progress',
      width: 150,
      render: (_, record) => (
        <Progress percent={record.progress || 0} size="small" status={record.status === 'CLOSED' ? 'normal' : 'active'} />
      )
    },
    {
      title: t('tasks.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'blue';
        if (status === 'IN_PROGRESS') color = 'orange';
        if (status === 'DONE') color = 'cyan';
        if (status === 'CLOSED') color = 'green';
        if (status === 'CANCELLED') color = 'red';
        return <Tag color={color}>{t(`status.${status}`)}</Tag>;
      }
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Button 
          type="link" 
          icon={<EyeOutlined />} 
          onClick={() => navigate(`/tasks/edit/${record.id}`)}
        >
          {t('common.edit')}
        </Button>
      )
    }
  ];

  // 1. HEAD (Trưởng phòng) Dashboard View
  const renderHeadDashboard = () => (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12}>
          <Card bordered={false} className="glass-card" style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
            <Statistic
              title={t('dashboard.activeProjects')}
              value={activeProjects.length}
              valueStyle={{ color: '#1890ff', fontWeight: 'bold' }}
              prefix={<ProjectOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12}>
          <Card bordered={false} className="glass-card" style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
            <Statistic
              title={t('dashboard.completedProjects')}
              value={completedProjects.length}
              valueStyle={{ color: '#52c41a', fontWeight: 'bold' }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Task Trend Stacked Column Chart for Head */}
      <Card 
        title={<Text strong style={{ fontSize: '16px' }}>{t('dashboard.taskTrend')}</Text>} 
        bordered={false} 
        className="glass-card"
        style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
        extra={
          activeProjects.length > 5 && (
            <Select 
              defaultValue="top5" 
              size="small" 
              style={{ width: 190 }}
              onChange={(val) => setFilterLimit(val)}
            >
              <Select.Option value="top5">{t('dashboard.top5Projects')}</Select.Option>
              <Select.Option value="all">{t('dashboard.allProjects')} ({activeProjects.length})</Select.Option>
            </Select>
          )
        }
      >
        <StackedBarChart data={getFilteredChartData(activeProjects)} t={t} />
      </Card>

      <Card 
        title={<Text strong style={{ fontSize: '16px' }}>{t('dashboard.assignedTasks')}</Text>} 
        bordered={false} 
        className="glass-card"
        style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
      >
        <Table
          columns={taskColumns}
          dataSource={assignedTasks}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          locale={{ emptyText: t('dashboard.noAssignedTasks') }}
        />
      </Card>
    </Space>
  );

  // 2. MANAGER (Quản lý) Dashboard View
  const renderManagerDashboard = () => (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Row gutter={[24, 24]}>
        {/* Active Projects List */}
        <Col xs={24} lg={8}>
          <Card 
            title={<Text strong style={{ fontSize: '16px' }}>{t('dashboard.activeProjectsList')}</Text>} 
            bordered={false} 
            className="glass-card"
            style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', height: '100%', minHeight: '380px' }}
          >
            <List
              dataSource={activeProjects}
              locale={{ emptyText: t('tasks.noActivities') }}
              renderItem={proj => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<AppstoreOutlined style={{ fontSize: '20px', color: '#1890ff', marginTop: '4px' }} />}
                    title={<Text strong>{proj.name}</Text>}
                    description={`${proj.description || ''}`}
                  />
                </List.Item>
              )}
              style={{ maxHeight: '300px', overflowY: 'auto' }}
            />
          </Card>
        </Col>

        {/* Stacked Bar Chart Card */}
        <Col xs={24} lg={16}>
          <Card 
            title={<Text strong style={{ fontSize: '16px' }}>{t('dashboard.taskTrend')}</Text>} 
            bordered={false} 
            className="glass-card"
            style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', height: '100%' }}
            extra={
              activeProjects.length > 5 && (
                <Select 
                  defaultValue="top5" 
                  size="small" 
                  style={{ width: 190 }}
                  onChange={(val) => setFilterLimit(val)}
                >
                  <Select.Option value="top5">{t('dashboard.top5Projects')}</Select.Option>
                  <Select.Option value="all">{t('dashboard.allProjects')} ({activeProjects.length})</Select.Option>
                </Select>
              )
            }
          >
            <DonutChart data={getFilteredChartData(activeProjects)} t={t} />
          </Card>
        </Col>
      </Row>

      {/* Assigned Tasks */}
      <Card 
        title={<Text strong style={{ fontSize: '16px' }}>{t('dashboard.assignedTasks')}</Text>} 
        bordered={false} 
        className="glass-card"
        style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
      >
        <Table
          columns={taskColumns}
          dataSource={assignedTasks}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          locale={{ emptyText: t('dashboard.noAssignedTasks') }}
        />
      </Card>

      {/* Member Workload Chart */}
      <Card
        title={
          <Space>
            <Text strong style={{ fontSize: '16px' }}>{t('dashboard.workloadAnalytics')}</Text>
            <Tag color="purple" style={{ fontWeight: 500 }}>Top 15</Tag>
          </Space>
        }
        bordered={false}
        className="glass-card"
        style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
      >
        <WorkloadChart tasks={tasks} projects={projects} t={t} />
      </Card>

      {/* Overdue & Upcoming Deadlines */}
      {(() => {
        const today = dayjs();
        const urgent = tasks.filter(task => {
          if (!task.dueDate || task.status === 'CLOSED' || task.status === 'CANCELLED') return false;
          const due = dayjs(task.dueDate);
          return due.diff(today, 'day') <= 3;
        }).sort((a, b) => dayjs(a.dueDate).diff(dayjs(b.dueDate)));

        if (urgent.length === 0) return null;
        return (
          <Card
            title={
              <Space>
                <Text strong style={{ fontSize: '16px', color: '#ef4444' }}>⚠ {t('dashboard.urgentDeadlines')}</Text>
                <Tag color="red">{urgent.length}</Tag>
              </Space>
            }
            bordered={false}
            className="glass-card"
            style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', border: '1px solid #fecaca' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {urgent.map(task => {
                const due = dayjs(task.dueDate);
                const daysLeft = due.diff(today, 'day');
                const isOverdue = daysLeft < 0;
                const color = isOverdue ? '#ef4444' : daysLeft <= 1 ? '#f97316' : '#eab308';
                const label = isOverdue ? t('dashboard.overdueDays', { days: Math.abs(daysLeft) }) : daysLeft === 0 ? t('dashboard.dueToday') : t('dashboard.dueInDays', { days: daysLeft });
                return (
                  <div key={task.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 16px',
                    background: isOverdue ? '#fff1f0' : '#fffbeb',
                    borderRadius: 8,
                    border: `1px solid ${isOverdue ? '#fecaca' : '#fde68a'}`,
                    cursor: 'pointer'
                  }} onClick={() => navigate(`/tasks/edit/${task.id}`)}
                  >
                    <div>
                      <Text strong style={{ fontSize: 13 }}>{task.title}</Text>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {task.project?.name} · {task.assignee?.fullName || t('tasks.unassigned')}
                      </div>
                    </div>
                    <Tag color={isOverdue ? 'red' : daysLeft <= 1 ? 'orange' : 'gold'} style={{ fontWeight: 700 }}>
                      {label}
                    </Tag>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })()}
    </Space>
  );

  // 3. EMPLOYEE (Nhân viên) Dashboard View
  const renderEmployeeDashboard = () => (
    <Card 
      title={<Text strong style={{ fontSize: '16px' }}>{t('dashboard.assignedTasks')}</Text>} 
      bordered={false} 
      className="glass-card"
      style={{ borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
    >
      <Table
        columns={taskColumns}
        dataSource={assignedTasks}
        rowKey="id"
        pagination={{ pageSize: 8 }}
        locale={{ emptyText: t('dashboard.noAssignedTasks') }}
      />
    </Card>
  );

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2} style={{ margin: 0 }}>{t('dashboard.title')}</Title>
        <Text type="secondary">
          {currentUser?.fullName} ({t(`role.${currentUser?.role.replace('ROLE_', '').toLowerCase()}`)})
        </Text>
      </div>

      {isHead && renderHeadDashboard()}
      {isManager && renderManagerDashboard()}
      {isEmployee && renderEmployeeDashboard()}
    </div>
  );
};

export default DashboardPage;
