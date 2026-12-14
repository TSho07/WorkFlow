import React, { useState, useEffect, useMemo } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Space, Progress, Segmented, Tooltip, DatePicker, Avatar, Switch, Tag } from 'antd';
import { PlusOutlined, UnorderedListOutlined, FieldTimeOutlined, CalendarOutlined, SearchOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import taskService from '../services/task.service';
import projectService from '../services/project.service';
import authService from '../services/auth.service';
import dayjs from 'dayjs';
import GanttView from '../components/GanttView';
import PageHeader from '../components/ui/PageHeader';
import { StatusBadge, PriorityBadge } from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';
import AutoAssignPreviewPanel from '../components/AutoAssignPreviewPanel';

const { TextArea } = Input;
const { Option } = Select;

const TasksPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [form] = Form.useForm();
  const watchedAssigneeId = Form.useWatch('assigneeId', form);
  const [viewMode, setViewMode] = useState('table');
  const [autoAssignPreview, setAutoAssignPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [autoAssigningTaskId, setAutoAssigningTaskId] = useState(null);

  const [isBatchModalVisible, setIsBatchModalVisible] = useState(false);
  const [batchProjectId, setBatchProjectId] = useState(null);
  const [batchIncludeManagers, setBatchIncludeManagers] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState(null);
  
  const user = authService.getCurrentUser();
  const isHead = user?.role === 'ROLE_HEAD';
  const isManager = user?.role === 'ROLE_MANAGER';
  const isEmployee = user?.role === 'ROLE_EMPLOYEE';

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const response = await taskService.getAllTasks();
      const sorted = response.data.sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeB !== timeA) {
          return timeB - timeA;
        }
        return (b.id || 0) - (a.id || 0);
      });
      setTasks(sorted);
    } catch {
      message.error(t('tasks.loadFailed', 'Không thể tải danh sách công việc'));
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await projectService.getAllProjects();
      setProjects(response.data);
    } catch {
      // Silently ignore
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchProjects();
  }, []);

  const filteredTasks = useMemo(() => {
    if (!searchQuery.trim()) return tasks;
    const q = searchQuery.toLowerCase();
    return tasks.filter(task =>
      task.title?.toLowerCase().includes(q) ||
      task.project?.name?.toLowerCase().includes(q) ||
      task.assignee?.fullName?.toLowerCase().includes(q)
    );
  }, [tasks, searchQuery]);

  const showModal = () => {
    form.resetFields();
    setAutoAssignPreview(null);
    setIsModalVisible(true);
  };

  const handlePreviewAutoAssign = async () => {
    const projectId = form.getFieldValue('projectId');
    if (!projectId) {
      message.warning('Vui lòng chọn dự án trước khi tự động chọn nhân viên!');
      return;
    }
    setLoadingPreview(true);
    try {
      const payload = {
        title: form.getFieldValue('title') || '',
        description: form.getFieldValue('description') || '',
        priority: form.getFieldValue('priority') || 'MEDIUM',
        dueDate: form.getFieldValue('dueDate') ? form.getFieldValue('dueDate').format('YYYY-MM-DD') : null,
        includeManagers: false,
      };
      const res = await taskService.previewAutoAssign(projectId, payload);
      setAutoAssignPreview(res.data);
      if (res.data?.selectedCandidate) {
        form.setFieldsValue({ assigneeId: res.data.selectedCandidate.userId });
        message.success(`Đề xuất: ${res.data.selectedCandidate.fullName} (${res.data.selectedCandidate.totalScore}đ)`);
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Không thể chạy thuật toán tự động chọn');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleQuickAutoAssign = async (taskId) => {
    setAutoAssigningTaskId(taskId);
    try {
      const res = await taskService.autoAssignTask(taskId, false);
      message.success(res.data?.message || 'Đã tự động giao công việc thành công!');
      fetchTasks();
    } catch (error) {
      message.error(error.response?.data?.message || 'Không thể tự động giao công việc');
    } finally {
      setAutoAssigningTaskId(null);
    }
  };

  const handleBatchAutoAssign = async () => {
    if (!batchProjectId) {
      message.warning('Vui lòng chọn dự án cần tự động giao việc!');
      return;
    }
    setBatchLoading(true);
    try {
      const res = await taskService.autoAssignAllInProject(batchProjectId, batchIncludeManagers);
      setBatchResult(res.data);
      message.success(res.data?.message || 'Hoàn tất tự động phân công!');
      fetchTasks();
    } catch (error) {
      message.error(error.response?.data?.message || 'Lỗi khi tự động phân công hàng loạt');
    } finally {
      setBatchLoading(false);
    }
  };

  const onFinish = async (values) => {
    setSubmitting(true);
    try {
      const taskData = {
        title: values.title,
        description: values.description,
        status: values.status || 'NEW',
        priority: values.priority || 'MEDIUM',
        assignee: values.assigneeId ? { id: values.assigneeId } : null,
        dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : null,
      };

      await taskService.createTask(values.projectId, taskData);
      message.success(t('tasks.taskCreatedSuccess'));
      setIsModalVisible(false);
      fetchTasks();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: '#',
      key: 'index',
      render: (_, __, i) => <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{i + 1}</span>,
      width: 52,
    },
    {
      title: t('tasks.name'),
      dataIndex: 'title',
      key: 'title',
      width: 240,
      sorter: (a, b) => a.title.localeCompare(b.title),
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
      filters: projects.map(p => ({ text: p.name, value: p.name })),
      onFilter: (value, record) => record.project?.name === value,
      filterSearch: true,
      width: 165,
      render: (name) => <span style={{ color: 'var(--text-secondary)' }}>{name || '—'}</span>,
    },
    { 
      title: t('tasks.assignee'), 
      dataIndex: ['assignee', 'fullName'], 
      key: 'assignee', 
      filters: [
        { text: t('tasks.unassigned', 'Unassigned'), value: 'unassigned' },
        ...Array.from(new Set(tasks.map(t => t.assignee?.fullName).filter(Boolean))).map(name => ({ text: name, value: name }))
      ],
      onFilter: (value, record) => {
        if (value === 'unassigned') return !record.assignee;
        return record.assignee?.fullName === value;
      },
      filterSearch: true,
      width: 170,
      render: (text) => text ? (
        <Space size={8}>
          <Avatar size={20} style={{ backgroundColor: 'var(--zinc-800)', color: '#fff', fontSize: 10, fontWeight: 600, borderRadius: 4 }}>
            {text.charAt(0).toUpperCase()}
          </Avatar>
          <span style={{ fontSize: 13 }}>{text}</span>
        </Space>
      ) : (
        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{t('tasks.unassigned')}</span>
      ),
    },
    {
      title: t('tasks.progress', 'Tiến độ'),
      key: 'progress',
      width: 150,
      render: (_, record) => {
        if (!record.assignee) {
          return <span style={{ color: 'var(--text-muted)' }}>—</span>;
        }
        return (
          <Progress 
            percent={record.progress || 0} 
            size="small" 
            status={record.status === 'CLOSED' ? 'normal' : (record.progress === 100 ? 'success' : 'active')} 
          />
        );
      }
    },
    { 
      title: t('tasks.status'), 
      dataIndex: 'status', 
      key: 'status',
      width: 145,
      filters: [
        { text: t('status.NEW'), value: 'NEW' },
        { text: t('status.IN_PROGRESS'), value: 'IN_PROGRESS' },
        { text: t('status.DONE'), value: 'DONE' },
        { text: t('status.CLOSED'), value: 'CLOSED' },
        { text: t('status.CANCELLED'), value: 'CANCELLED' },
      ],
      onFilter: (value, record) => record.status === value,
      render: (status) => <StatusBadge status={status} />,
    },
    {
      title: t('tasks.dueDate', 'Hạn hoàn thành'),
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 140,
      sorter: (a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return dayjs(a.dueDate).diff(dayjs(b.dueDate));
      },
      render: (dueDate, record) => {
        if (!dueDate) return <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>;
        if (record.status === 'CLOSED' || record.status === 'CANCELLED') {
          return <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{dayjs(dueDate).format('DD/MM/YYYY')}</span>;
        }
        const daysLeft = dayjs(dueDate).diff(dayjs(), 'day');
        const isOverdue = daysLeft < 0;
        const isUrgent = daysLeft >= 0 && daysLeft <= 3;
        const textColor = isOverdue ? 'var(--status-danger)' : isUrgent ? 'var(--status-warning)' : 'var(--text-secondary)';
        const label = isOverdue
          ? `Trễ ${Math.abs(daysLeft)}n`
          : daysLeft === 0 ? 'Hôm nay'
          : `+${daysLeft}n`;
        return (
          <Tooltip title={`Hạn: ${dayjs(dueDate).format('DD/MM/YYYY')}`}>
            <span style={{ fontSize: 12, fontWeight: 500, fontFamily: 'var(--font-mono)', color: textColor }}>
              {dayjs(dueDate).format('DD/MM')} ({label})
            </span>
          </Tooltip>
        );
      }
    },
    { 
      title: t('tasks.priority', 'Ưu tiên'), 
      dataIndex: 'priority', 
      key: 'priority',
      width: 115,
      filters: [
        { text: t('tasks.priorityHigh', 'High'), value: 'HIGH' },
        { text: t('tasks.priorityMedium', 'Medium'), value: 'MEDIUM' },
        { text: t('tasks.priorityLow', 'Low'), value: 'LOW' },
      ],
      onFilter: (value, record) => record.priority === value,
      render: (priority) => <PriorityBadge priority={priority} />,
    },
    {
      title: '',
      key: 'action',
      width: 155,
      align: 'right',
      render: (_, record) => {
        const isProjectMember = projects.some(p => p.id === record.project?.id);
        const canEdit = isHead || isManager || (isEmployee && isProjectMember);
        const canAutoAssign = (isHead || isManager) && !record.assignee && record.status !== 'CLOSED' && record.status !== 'CANCELLED';
        return (
          <Space size={6}>
            {canAutoAssign && (
              <Tooltip title="Tự động chọn nhân viên tối ưu và giao việc">
                <Button
                  size="small"
                  icon={<ThunderboltOutlined />}
                  loading={autoAssigningTaskId === record.id}
                  onClick={() => handleQuickAutoAssign(record.id)}
                >
                  Tự giao
                </Button>
              </Tooltip>
            )}
            {canEdit && (
              <Button size="small" className="row-action-btn" onClick={() => navigate(`/tasks/edit/${record.id}`)}>
                {t('common.edit')}
              </Button>
            )}
          </Space>
        );
      }
    },
  ];

  return (
    <section aria-label={t('tasks.title')}>
      <PageHeader
        title={t('tasks.title')}
        subtitle="Danh sách công việc, hạn hoàn thành và tiến độ thực hiện"
        badge={
          <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '1px 7px', borderRadius: 4, border: '1px solid var(--border-default)' }}>
            {filteredTasks.length}
          </span>
        }
        extra={
          <>
            <Input
              placeholder="Tìm công việc, dự án, người nhận..."
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: 240 }}
              allowClear
              aria-label="Tìm kiếm công việc"
            />
            <Segmented
              value={viewMode}
              onChange={(value) => setViewMode(value)}
              options={[
                {
                  value: 'table',
                  icon: <UnorderedListOutlined />,
                  label: t('tasks.viewList', 'Danh sách')
                },
                {
                  value: 'timeline',
                  icon: <FieldTimeOutlined />,
                  label: t('tasks.timeline', 'Timeline')
                }
              ]}
            />
            {(isHead || isManager) && (
              <>
                <Button
                  icon={<ThunderboltOutlined />}
                  onClick={() => {
                    setBatchResult(null);
                    setBatchProjectId(null);
                    setIsBatchModalVisible(true);
                  }}
                >
                  Tự giao việc
                </Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => showModal()}>
                  {t('tasks.addNew')}
                </Button>
              </>
            )}
          </>
        }
      />

      {viewMode === 'table' && (
        <Table
          columns={columns}
          dataSource={filteredTasks}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          locale={{
            emptyText: (
              <EmptyState
                title="Chưa có công việc nào"
                description="Không tìm thấy công việc phù hợp hoặc chưa có công việc được tạo."
                actionLabel={(isHead || isManager) ? t('tasks.addNew') : undefined}
                onAction={(isHead || isManager) ? () => showModal() : undefined}
              />
            ),
          }}
        />
      )}

      {viewMode === 'timeline' && (
        <div className="surface-card" style={{ padding: '16px 20px' }}>
          <GanttView tasks={filteredTasks} />
        </div>
      )}

      <Modal 
        title={t('tasks.addNew')} 
        open={isModalVisible} 
        onCancel={() => setIsModalVisible(false)} 
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={onFinish} style={{ marginTop: 16 }}>
          <Form.Item name="projectId" label={t('tasks.project')} rules={[{ required: true, message: t('tasks.requiredProject') }]}>
            <Select placeholder={t('tasks.chooseProject')}>
              {projects.filter(p => p.status === 'ACTIVE').map(p => <Option key={p.id} value={p.id}>{p.name}</Option>)}
            </Select>
          </Form.Item>
          
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.projectId !== currentValues.projectId}
          >
            {({ getFieldValue }) => {
              const projectId = getFieldValue('projectId');
              const project = projects.find(p => p.id === projectId);
              const sortedMembers = (() => {
                if (!project || !project.members) return [];
                const roleWeight = { 'ROLE_HEAD': 1, 'ROLE_MANAGER': 2, 'ROLE_EMPLOYEE': 3 };
                return [...project.members]
                  .filter(m => m.role !== 'ROLE_ADMIN')
                  .sort((a, b) => (roleWeight[a.role] || 99) - (roleWeight[b.role] || 99));
              })();

              return (
                <Form.Item label={t('tasks.assignee')}>
                  <Space.Compact style={{ width: '100%' }}>
                    <Form.Item name="assigneeId" noStyle>
                      <Select 
                        placeholder={t('tasks.chooseEmployee')}
                        disabled={isEmployee || !projectId}
                        allowClear
                        style={{ minWidth: 0, flex: 1 }}
                      >
                        {sortedMembers.map(m => (
                          <Option key={m.id} value={m.id}>
                            {m.fullName}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Button 
                      type="default" 
                      htmlType="button"
                      disabled={isEmployee || !projectId}
                      style={{ flexShrink: 0 }}
                      onClick={() => {
                        form.setFieldsValue({ assigneeId: user?.id });
                      }}
                    >
                      {t('tasks.assignToMe', 'Giao cho tôi')}
                    </Button>
                    {(isHead || isManager) && (
                      <Tooltip title="Hệ thống tự phân tích tải việc, hạn chót, hiệu suất & ngữ cảnh để chọn nhân viên tối ưu">
                        <Button
                          type="default"
                          htmlType="button"
                          icon={<ThunderboltOutlined />}
                          loading={loadingPreview}
                          disabled={!projectId}
                          style={{ flexShrink: 0 }}
                          onClick={handlePreviewAutoAssign}
                        >
                          Tự động
                        </Button>
                      </Tooltip>
                    )}
                  </Space.Compact>
                </Form.Item>
              );
            }}
          </Form.Item>

          {autoAssignPreview && (
            <AutoAssignPreviewPanel
              result={autoAssignPreview}
              selectedUserId={watchedAssigneeId}
              onSelectCandidate={(uid) => form.setFieldsValue({ assigneeId: uid })}
            />
          )}

          <Form.Item name="title" label={t('tasks.name')} rules={[{ required: true, message: t('tasks.requiredTitle') }]}>
            <Input disabled={isEmployee} placeholder="Nhập tiêu đề công việc..." />
          </Form.Item>
          <Form.Item name="description" label={t('tasks.desc')}>
            <TextArea rows={3} disabled={isEmployee} placeholder="Mô tả chi tiết yêu cầu..." />
          </Form.Item>
          
          <Form.Item name="priority" label={t('tasks.priority', 'Mức ưu tiên')} rules={[{ required: true }]} initialValue="MEDIUM">
            <Select disabled={isEmployee}>
              <Option value="HIGH">{t('tasks.priorityHigh', 'Cao')}</Option>
              <Option value="MEDIUM">{t('tasks.priorityMedium', 'Trung bình')}</Option>
              <Option value="LOW">{t('tasks.priorityLow', 'Thấp')}</Option>
            </Select>
          </Form.Item>

          {!isEmployee && (
            <Form.Item name="dueDate" label={<Space size={6}><CalendarOutlined />{t('tasks.dueDate', 'Hạn hoàn thành')}</Space>}>
              <DatePicker
                style={{ width: '100%' }}
                format="DD/MM/YYYY"
                placeholder={t('tasks.selectDueDate', 'Chọn ngày hoàn thành...')}
                disabledDate={(current) => current && current < dayjs().startOf('day')}
              />
            </Form.Item>
          )}

          <Form.Item style={{ marginBottom: 0, marginTop: 20 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setIsModalVisible(false)}>{t('common.cancel')}</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {t('tasks.addNew')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          <Space size={8}>
            <ThunderboltOutlined style={{ color: 'var(--status-info)' }} />
            <span>Tự động phân công công việc theo dự án</span>
          </Space>
        }
        open={isBatchModalVisible}
        onCancel={() => setIsBatchModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsBatchModalVisible(false)}>
            Đóng
          </Button>,
          <Button
            key="run"
            type="primary"
            icon={<ThunderboltOutlined />}
            loading={batchLoading}
            disabled={!batchProjectId}
            onClick={handleBatchAutoAssign}
          >
            Chạy tự động giao việc
          </Button>,
        ]}
        width={620}
        destroyOnClose
      >
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Hệ thống sẽ sắp xếp các công việc chưa có người nhận theo <strong>Độ ưu tiên (Cao → Thấp)</strong> và <strong>Hạn chót gần nhất</strong>, sau đó phân bổ cân bằng tải tự động cho nhân viên trong dự án.
          </div>

          <div>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Chọn dự án đang hoạt động</div>
            <Select
              style={{ width: '100%' }}
              placeholder="Chọn dự án..."
              value={batchProjectId}
              onChange={(val) => {
                setBatchProjectId(val);
                setBatchResult(null);
              }}
            >
              {projects.filter(p => p.status === 'ACTIVE').map(p => (
                <Option key={p.id} value={p.id}>{p.name}</Option>
              ))}
            </Select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 6, background: 'var(--bg-subtle)', border: '1px solid var(--border-default)' }}>
            <span style={{ fontSize: 13 }}>Bao gồm cả Quản lý (MANAGER) vào danh sách ứng viên</span>
            <Switch checked={batchIncludeManagers} onChange={setBatchIncludeManagers} size="small" />
          </div>

          {batchResult && (
            <div style={{ borderTop: '1px solid var(--border-default)', paddingTop: 12 }}>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
                Kết quả: Đã phân công {batchResult.totalAssigned}/{batchResult.totalUnassignedFound} công việc
              </div>
              {batchResult.assignments && batchResult.assignments.length > 0 ? (
                <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {batchResult.assignments.map((item) => (
                    <div
                      key={item.taskId}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 6,
                        border: '1px solid var(--border-default)',
                        background: 'var(--bg-surface)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, fontSize: 13 }}>{item.taskTitle}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {item.selectedCandidate?.reason}
                        </div>
                      </div>
                      <Space size={6} style={{ flexShrink: 0 }}>
                        <PriorityBadge priority={item.priority} />
                        <Tag color="blue" style={{ margin: 0 }}>
                          {item.selectedCandidate?.fullName} ({item.selectedCandidate?.totalScore}đ)
                        </Tag>
                      </Space>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{batchResult.message}</div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </section>
  );
};

export default TasksPage;
