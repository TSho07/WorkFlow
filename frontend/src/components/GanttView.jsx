import React, { useState, useMemo } from 'react';
import { Empty, Typography, Tag, Tooltip } from 'antd';
import dayjs from 'dayjs';

const { Text } = Typography;

const STATUS_COLOR = {
  NEW: '#6366f1',
  IN_PROGRESS: '#f97316',
  CLOSED: '#10b981',
  CANCELLED: '#94a3b8',
};

const STATUS_LABEL = {
  NEW: 'Mới',
  IN_PROGRESS: 'Đang làm',
  CLOSED: 'Đã đóng',
  CANCELLED: 'Đã hủy',
};

const ROW_H = 42;
const ROW_GAP = 8;
const LABEL_W = 200;
const PADDING_TOP = 56; // space for date header
const PADDING_BOTTOM = 20;

const GanttView = ({ tasks }) => {
  const [hoveredId, setHoveredId] = useState(null);

  // Only tasks with dueDate, sorted by dueDate
  const ganttTasks = useMemo(() => {
    return tasks
      .filter(t => t.dueDate && t.status !== 'CANCELLED')
      .sort((a, b) => dayjs(a.dueDate).diff(dayjs(b.dueDate)));
  }, [tasks]);

  const noDateTasks = tasks.filter(t => !t.dueDate && t.status !== 'CANCELLED');

  if (ganttTasks.length === 0) {
    return (
      <div>
        <Empty
          description={
            <span>
              Chưa có task nào có hạn hoàn thành.{' '}
              <Text type="secondary" style={{ fontSize: 12 }}>
                Hãy thiết lập <b>Hạn hoàn thành</b> cho các task trong trang chỉnh sửa.
              </Text>
            </span>
          }
          style={{ padding: '40px 0' }}
        />
        {noDateTasks.length > 0 && (
          <div style={{ marginTop: 12, padding: '10px 16px', background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
            <Text style={{ fontSize: 12, color: '#92400e' }}>
              ⚠ Còn <b>{noDateTasks.length}</b> task chưa được gán hạn hoàn thành
            </Text>
          </div>
        )}
      </div>
    );
  }

  // Compute date range
  const today = dayjs().startOf('day');
  const minDate = dayjs(ganttTasks[0].dueDate).subtract(14, 'day').startOf('day');
  const maxDate = dayjs(ganttTasks[ganttTasks.length - 1].dueDate).add(7, 'day').startOf('day');
  const totalDays = maxDate.diff(minDate, 'day');

  const svgWidth = Math.max(900, LABEL_W + totalDays * 28);
  const svgHeight = PADDING_TOP + ganttTasks.length * (ROW_H + ROW_GAP) + PADDING_BOTTOM;

  const dateToX = (d) => {
    const days = dayjs(d).startOf('day').diff(minDate, 'day');
    return LABEL_W + (days / totalDays) * (svgWidth - LABEL_W);
  };

  const todayX = dateToX(today);

  // Build week/month tick marks
  const ticks = [];
  let cursor = minDate.clone();
  while (cursor.isBefore(maxDate)) {
    ticks.push(cursor.clone());
    cursor = cursor.add(7, 'day');
  }

  return (
    <div style={{ overflowX: 'auto', width: '100%', position: 'relative', userSelect: 'none' }}>
      {/* Legend */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
        {Object.entries(STATUS_COLOR).map(([status, color]) => (
          <span key={status} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: color }} />
            {STATUS_LABEL[status]}
          </span>
        ))}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#ef4444' }}>
          <span style={{ display: 'inline-block', width: 2, height: 14, background: '#ef4444', borderRadius: 1 }} />
          Hôm nay
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        width={svgWidth}
        height={svgHeight}
        style={{ display: 'block', fontFamily: 'Inter, sans-serif' }}
      >
        {/* Background bands (alternating weeks) */}
        {ticks.map((tick, i) => {
          const x1 = dateToX(tick);
          const x2 = i + 1 < ticks.length ? dateToX(ticks[i + 1]) : svgWidth;
          return (
            <rect
              key={i}
              x={x1}
              y={PADDING_TOP}
              width={x2 - x1}
              height={svgHeight - PADDING_TOP - PADDING_BOTTOM}
              fill={i % 2 === 0 ? '#fafafa' : '#f1f5f9'}
            />
          );
        })}

        {/* Tick labels */}
        {ticks.map((tick, i) => {
          const x = dateToX(tick);
          return (
            <g key={i}>
              <line x1={x} y1={28} x2={x} y2={PADDING_TOP} stroke="#cbd5e1" strokeWidth={1} />
              <text x={x + 4} y={22} fontSize="10" fill="#64748b" fontWeight="500">
                {tick.format('DD/MM')}
              </text>
              <text x={x + 4} y={38} fontSize="9" fill="#94a3b8">
                T{tick.week?.() ?? tick.isoWeek?.() ?? ''}
              </text>
            </g>
          );
        })}

        {/* Header divider */}
        <line x1={0} y1={PADDING_TOP} x2={svgWidth} y2={PADDING_TOP} stroke="#e2e8f0" strokeWidth={1.5} />
        <rect x={0} y={0} width={LABEL_W} height={PADDING_TOP} fill="white" />
        <text x={12} y={34} fontSize="12" fill="#334155" fontWeight="600">Tên công việc</text>

        {/* Task rows */}
        {ganttTasks.map((task, idx) => {
          const y = PADDING_TOP + idx * (ROW_H + ROW_GAP) + ROW_GAP / 2;
          const dueX = dateToX(task.dueDate);
          const isOverdue = dayjs(task.dueDate).isBefore(today) && task.status !== 'CLOSED';
          const isUrgent = !isOverdue && dayjs(task.dueDate).diff(today, 'day') <= 3 && task.status !== 'CLOSED';
          const barColor = isOverdue ? '#ef4444' : isUrgent ? '#f97316' : STATUS_COLOR[task.status] || '#6366f1';
          const isHovered = hoveredId === task.id;

          // Bar starts 7 days before dueDate (symbolic duration) or from createdAt if available
          const startX = Math.max(LABEL_W + 2, dueX - (svgWidth - LABEL_W) * 0.07);
          const barWidth = Math.max(12, dueX - startX);

          return (
            <g
              key={task.id}
              onMouseEnter={() => setHoveredId(task.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{ cursor: 'default' }}
            >
              {/* Row background */}
              <rect
                x={0}
                y={y}
                width={svgWidth}
                height={ROW_H}
                fill={isHovered ? '#f0f9ff' : 'transparent'}
                rx={4}
              />

              {/* Task name label */}
              <foreignObject x={4} y={y + 4} width={LABEL_W - 8} height={ROW_H - 8}>
                <div
                  xmlns="http://www.w3.org/1999/xhtml"
                  style={{
                    fontSize: 11,
                    fontWeight: isHovered ? 700 : 500,
                    color: isOverdue ? '#ef4444' : '#1e293b',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    lineHeight: '18px',
                  }}
                  title={task.title}
                >
                  {isOverdue && '⚠ '}
                  {task.title}
                </div>
                <div
                  xmlns="http://www.w3.org/1999/xhtml"
                  style={{ fontSize: 9, color: '#94a3b8', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}
                >
                  {task.project?.name}
                </div>
              </foreignObject>

              {/* Separator line */}
              <line x1={LABEL_W} y1={y} x2={LABEL_W} y2={y + ROW_H} stroke="#e2e8f0" strokeWidth={1} />

              {/* Task bar */}
              <rect
                x={startX}
                y={y + ROW_H * 0.2}
                width={barWidth}
                height={ROW_H * 0.6}
                fill={barColor}
                rx={6}
                ry={6}
                opacity={isHovered ? 1 : 0.78}
                style={{ transition: 'opacity 0.15s' }}
              />

              {/* Progress fill */}
              {task.progress > 0 && task.status !== 'CLOSED' && (
                <rect
                  x={startX}
                  y={y + ROW_H * 0.2}
                  width={barWidth * (task.progress / 100)}
                  height={ROW_H * 0.6}
                  fill="white"
                  rx={6}
                  ry={6}
                  opacity={0.25}
                />
              )}

              {/* Due date marker */}
              <line
                x1={dueX}
                y1={y + 4}
                x2={dueX}
                y2={y + ROW_H - 4}
                stroke={barColor}
                strokeWidth={2}
                strokeDasharray="2 2"
                opacity={0.7}
              />

              {/* Hover tooltip */}
              {isHovered && (
                <g>
                  <rect
                    x={dueX + 6}
                    y={y + 2}
                    width={148}
                    height={ROW_H - 4}
                    fill="white"
                    rx={6}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                    filter="drop-shadow(0 2px 6px rgba(0,0,0,0.1))"
                  />
                  <text x={dueX + 12} y={y + 16} fontSize="10" fontWeight="600" fill="#1e293b">
                    {task.title.length > 18 ? task.title.substring(0, 16) + '…' : task.title}
                  </text>
                  <text x={dueX + 12} y={y + 28} fontSize="9" fill="#64748b">
                    Hạn: {dayjs(task.dueDate).format('DD/MM/YYYY')}
                  </text>
                  <text x={dueX + 12} y={y + 38} fontSize="9" fill={barColor} fontWeight="600">
                    {isOverdue ? `Trễ ${Math.abs(dayjs(task.dueDate).diff(today, 'day'))} ngày` :
                      task.status === 'CLOSED' ? 'Đã hoàn thành' :
                      `Còn ${dayjs(task.dueDate).diff(today, 'day')} ngày · ${task.progress}%`}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Today vertical line */}
        {todayX >= LABEL_W && todayX <= svgWidth && (
          <g>
            <line
              x1={todayX}
              y1={PADDING_TOP}
              x2={todayX}
              y2={svgHeight - PADDING_BOTTOM}
              stroke="#ef4444"
              strokeWidth={2}
              strokeDasharray="6 3"
              opacity={0.7}
            />
            <rect x={todayX - 22} y={PADDING_TOP - 18} width={44} height={16} fill="#ef4444" rx={4} />
            <text x={todayX} y={PADDING_TOP - 7} textAnchor="middle" fontSize="9" fill="white" fontWeight="bold">
              Hôm nay
            </text>
          </g>
        )}
      </svg>

      {/* Tasks without dueDate */}
      {noDateTasks.length > 0 && (
        <div style={{ marginTop: 16, padding: '10px 16px', background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
          <Text style={{ fontSize: 12, color: '#92400e' }}>
            ⚠ <b>{noDateTasks.length}</b> task chưa có hạn hoàn thành (không hiển thị trên biểu đồ):
            {' '}{noDateTasks.map(t => t.title).join(', ')}
          </Text>
        </div>
      )}
    </div>
  );
};

export default GanttView;
