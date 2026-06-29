import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Space, Tag, Typography, Slider, Progress, Upload, Segmented, Tooltip, DatePicker } from 'antd';
import { PlusOutlined, EditOutlined, CheckCircleOutlined, UploadOutlined, FileOutlined, UnorderedListOutlined, FieldTimeOutlined, CalendarOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import taskService from '../services/task.service';
import projectService from '../services/project.service';
import authService from '../services/auth.service';
import api from '../services/api';
import dayjs from 'dayjs';
import GanttView from '../components/GanttView';

const { TextArea } = Input;
const { Option } = Select;
const { Title } = Typography;

const TasksPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [reports, setReports] = useState([]);
  const [form] = Form.useForm();
  const [viewMode, setViewMode] = useState('table');
  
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
    } catch (error) {
      message.error(t('tasks.loadFailed', 'Could not load task list'));
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await projectService.getAllProjects();
      setProjects(response.data);
    } catch (error) {
      console.error('Could not load project list');
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchProjects();
  }, []);

  const showModal = () => {
    setEditingTask(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await taskService.updateStatus(taskId, newStatus);
      message.success(t('tasks.statusUpdatedSuccess'));
      fetchTasks();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    }
  };

  const onFinish = async (values) => {
    try {
      const taskData = {
        title: values.title,
        description: values.description,
        status: values.status || 'NEW',
        priority: values.priority || 'MEDIUM',
        assignee: values.assigneeId ? { id: values.assigneeId } : null,
        dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : null,
      };

      if (editingTask) {
        await taskService.updateTask(editingTask.id, taskData);
        message.success(t('tasks.taskUpdatedSuccess'));
      } else {
        await taskService.createTask(values.projectId, taskData);
        message.success(t('tasks.taskCreatedSuccess'));
      }
      setIsModalVisible(false);
      fetchTasks();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    }
  };

  const columns = [
    { title: 'No.', key: 'index', render: (_, __, i) => i + 1, width: 60 },
    { title: t('tasks.name'), dataIndex: 'title', key: 'title', render: (text) => <strong>{text}</strong>, width:180 },
    { 
      title: t('tasks.project'), 
      dataIndex: ['project', 'name'], 
      key: 'project',
      filters: projects.map(p => ({ text: p.name, value: p.name })),
      onFilter: (value, record) => record.project?.name === value,
      filterSearch: true,
      width:120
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
      render: (text) => text || <Tag color="default">{t('tasks.unassigned')}</Tag> ,
      width: 170
    },
    {
      title: t('tasks.progress', 'Progress'),
      key: 'progress',
      width: 220,
      render: (_, record) => {
        if (!record.assignee) {
          return '-';
        }
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
            <Progress 
              percent={record.progress || 0} 
              size="small" 
              status={record.status === 'CLOSED' ? 'normal' : (record.progress === 100 ? 'success' : 'active')} 
            />
          </div>
        );
      }
    },
    { 
      title: t('tasks.status'), 
      dataIndex: 'status', 
      key: 'status',
      filters: [
        { text: t('status.NEW'), value: 'NEW' },
        { text: t('status.IN_PROGRESS'), value: 'IN_PROGRESS' },
        { text: t('status.DONE'), value: 'DONE' },
        { text: t('status.CLOSED'), value: 'CLOSED' },
        { text: t('status.CANCELLED'), value: 'CANCELLED' },
      ],
      onFilter: (value, record) => record.status === value,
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
      title: t('tasks.dueDate', 'Hạn hoàn thành'),
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 160,
      sorter: (a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return dayjs(a.dueDate).diff(dayjs(b.dueDate));
      },
      render: (dueDate, record) => {
        if (!dueDate) return <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>;
        if (record.status === 'CLOSED' || record.status === 'CANCELLED') {
          return <Tag style={{ fontSize: 11 }}>{dayjs(dueDate).format('DD/MM/YYYY')}</Tag>;
        }
        const daysLeft = dayjs(dueDate).diff(dayjs(), 'day');
        const isOverdue = daysLeft < 0;
        const isUrgent = daysLeft >= 0 && daysLeft <= 3;
        const color = isOverdue ? 'red' : isUrgent ? 'orange' : 'green';
        const label = isOverdue
          ? `Trễ ${Math.abs(daysLeft)}n`
          : daysLeft === 0 ? 'Hôm nay!'
          : `+${daysLeft}n`;
        return (
          <Tooltip title={`Hạn: ${dayjs(dueDate).format('DD/MM/YYYY')} (${isOverdue ? 'Trễ ' + Math.abs(daysLeft) + ' ngày' : 'Còn ' + daysLeft + ' ngày'})`}>
            <Tag color={color} style={{ fontSize: 11, fontWeight: 600, cursor: 'default' }}>
              {dayjs(dueDate).format('DD/MM')} · {label}
            </Tag>
          </Tooltip>
        );
      }
    },
    { 
      title: t('tasks.priority', 'Priority'), 
      dataIndex: 'priority', 
      key: 'priority',
      filters: [
        { text: 'HIGH', value: 'HIGH' },
        { text: 'MEDIUM', value: 'MEDIUM' },
        { text: 'LOW', value: 'LOW' },
      ],
      onFilter: (value, record) => record.priority === value,
      render: (priority) => {
        const val = priority || 'MEDIUM';
        let color = 'orange';
        let text = t('tasks.priorityMedium', 'Medium');
        if (val === 'HIGH') { color = 'red'; text = t('tasks.priorityHigh', 'High'); }
        if (val === 'MEDIUM') { color = 'orange'; text = t('tasks.priorityMedium', 'Medium'); }
        if (val === 'LOW') { color = 'green'; text = t('tasks.priorityLow', 'Low'); }
        return <Tag color={color}>{text}</Tag>;
      }
    },
    {
      title: t('common.action'),
      key: 'action',
      render: (_, record) => {
        const isProjectMember = projects.some(p => p.id === record.project?.id);
        const canEdit = isHead || isManager || (isEmployee && isProjectMember);
        return (
          <Space size="middle">
            {canEdit && (
              <Button type="link" icon={<EditOutlined />} onClick={() => navigate(`/tasks/edit/${record.id}`)}>
                {t('common.edit')}
              </Button>
            )}
          </Space>
        );
      }
    },
  ];



  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={2} style={{ margin: 0 }}>{t('tasks.title')}</Title>
        <Space size="middle">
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
            <Button type="primary" icon={<PlusOutlined />} onClick={() => showModal()}>
              {t('tasks.addNew')}
            </Button>
          )}
        </Space>
      </div>

      {viewMode === 'table' && (
        <Table columns={columns} dataSource={tasks} rowKey="id" loading={loading} />
      )}
      {viewMode === 'timeline' && (
        <div style={{ background: 'white', borderRadius: 12, padding: '20px 24px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
          <GanttView tasks={tasks} />
        </div>
      )}

      <Modal 
        title={editingTask ? t('tasks.editTask') : t('tasks.addNew')} 
        open={isModalVisible} 
        onCancel={() => setIsModalVisible(false)} 
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={onFinish}>
          {!editingTask && (
            <Form.Item name="projectId" label={t('tasks.project')} rules={[{ required: true, message: t('tasks.requiredProject') }]}>
              <Select placeholder={t('tasks.chooseProject')}>
                {projects.filter(p => p.status === 'ACTIVE').map(p => <Option key={p.id} value={p.id}>{p.name}</Option>)}
              </Select>
            </Form.Item>
          )}
          
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.projectId !== currentValues.projectId}
          >
            {({ getFieldValue }) => {
              const projectId = editingTask ? editingTask.project?.id : getFieldValue('projectId');
              const project = projects.find(p => p.id === projectId);
              return (
                 <Form.Item 
                   label={t('tasks.assignee')}
                 >
                   {(() => {
                     const sortedMembers = (() => {
                       if (!project || !project.members) return [];
                       const roleWeight = {
                         'ROLE_HEAD': 1,
                         'ROLE_MANAGER': 2,
                         'ROLE_EMPLOYEE': 3
                       };
                       return [...project.members]
                         .filter(m => m.role !== 'ROLE_ADMIN')
                         .sort((a, b) => (roleWeight[a.role] || 99) - (roleWeight[b.role] || 99));
                     })();

                     return (
                       <Space.Compact style={{ width: '100%' }}>
                         <Form.Item name="assigneeId" noStyle rules={[{ required: true, message: t('tasks.requiredAssignee', 'Vui lòng chọn người phân công') }]}>
                           <Select 
                             placeholder={t('tasks.chooseEmployee')}
                             disabled={isEmployee || (!projectId && !editingTask)}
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
                           type="primary" 
                           htmlType="button"
                           disabled={isEmployee || (!projectId && !editingTask)}
                           style={{ flexShrink: 0 }}
                           onClick={() => {
                             form.setFieldsValue({ assigneeId: user?.id });
                           }}
                         >
                           {t('tasks.assignToMe', 'Phân công cho tôi')}
                         </Button>
                       </Space.Compact>
                     );
                   })()}
                 </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item name="title" label={t('tasks.name')} rules={[{ required: true, message: t('tasks.requiredTitle') }]}>
            <Input disabled={isEmployee} />
          </Form.Item>
          <Form.Item name="description" label={t('tasks.desc')}>
            <TextArea rows={4} disabled={isEmployee} />
          </Form.Item>
          
          <Form.Item name="priority" label={t('tasks.priority', 'Priority')} rules={[{ required: true }]} initialValue="MEDIUM">
            <Select disabled={isEmployee}>
              <Option value="HIGH">{t('tasks.priorityHigh', 'High')}</Option>
              <Option value="MEDIUM">{t('tasks.priorityMedium', 'Medium')}</Option>
              <Option value="LOW">{t('tasks.priorityLow', 'Low')}</Option>
            </Select>
          </Form.Item>

          {!isEmployee && (
            <Form.Item name="dueDate" label={<Space><CalendarOutlined />{t('tasks.dueDate', 'Hạn hoàn thành')}</Space>}>
              <DatePicker
                style={{ width: '100%' }}
                format="DD/MM/YYYY"
                placeholder={t('tasks.selectDueDate', 'Chọn ngày hoàn thành...')}
                disabledDate={(current) => current && current < dayjs().startOf('day')}
              />
            </Form.Item>
          )}

          {editingTask && (
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.assigneeId !== currentValues.assigneeId}
            >
              {({ getFieldValue }) => {
                const currentAssigneeId = getFieldValue('assigneeId');
                const hasAssignee = currentAssigneeId !== undefined && currentAssigneeId !== null;
                const isClosedDisabled = hasAssignee && (editingTask.progress || 0) < 100;
                return (
                  <Form.Item 
                    name="status" 
                    label={t('tasks.status')} 
                    rules={[{ required: true }]}
                  >
                    <Select disabled={isEmployee}>
                      <Option value="NEW">{t('status.NEW')}</Option>
                      <Option value="IN_PROGRESS">{t('status.IN_PROGRESS')}</Option>
                      <Option value="CLOSED" disabled={isClosedDisabled}>
                        {t('status.CLOSED')} {isClosedDisabled ? ` (${t('tasks.requires100Progress', 'requires 100% progress')})` : ''}
                      </Option>
                      <Option value="CANCELLED">{t('status.CANCELLED')}</Option>
                    </Select>
                  </Form.Item>
                );
              }}
            </Form.Item>
          )}

          {editingTask && (
            <Form.Item label={t('tasks.progress', 'Progress')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Slider
                  min={0}
                  max={100}
                  value={editingTask.progress || 0}
                  disabled={!isEmployee || editingTask.assignee?.id !== user?.id}
                  onChange={(val) => {
                    setEditingTask({ ...editingTask, progress: val });
                  }}
                  onAfterChange={async (val) => {
                    try {
                      await taskService.updateProgress(editingTask.id, val);
                      message.success(t('tasks.progressUpdatedSuccess', 'Progress updated successfully!'));
                      fetchTasks();
                    } catch (error) {
                      message.error(error.response?.data?.message || t('common.error'));
                      const originalTask = tasks.find(t => t.id === editingTask.id);
                      if (originalTask) {
                        setEditingTask({ ...editingTask, progress: originalTask.progress });
                      }
                    }
                  }}
                  style={{ flex: 1 }}
                />
                <span style={{ fontSize: '14px', fontWeight: 'bold', minWidth: '40px', textAlign: 'right' }}>
                  {editingTask.progress || 0}%
                </span>
              </div>
            </Form.Item>
          )}

          {editingTask && (
            <div style={{ marginBottom: 16, padding: '12px', background: '#f5f5f5', borderRadius: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Typography.Text strong>
                  {t('tasks.submittedReports', 'Submitted Reports')}:
                </Typography.Text>
                {isEmployee && editingTask.assignee?.id === user?.id && (
                  <Upload
                    customRequest={async ({ file, onSuccess, onError }) => {
                      const formData = new FormData();
                      formData.append('file', file);
                      try {
                        const response = await api.post(`tasks/${editingTask.id}/report`, formData, {
                          headers: {
                            'Content-Type': 'multipart/form-data'
                          }
                        });
                        onSuccess(response.data);
                        message.success(t('tasks.uploadSuccess', 'Report uploaded successfully!'));
                        const res = await taskService.getReports(editingTask.id);
                        setReports(res.data);
                        fetchTasks();
                      } catch (err) {
                        onError(err);
                        message.error(err.response?.data?.message || t('tasks.uploadFailed', 'Failed to upload report!'));
                      }
                    }}
                    showUploadList={false}
                  >
                    <Button icon={<UploadOutlined />} size="small" type="primary" ghost>
                      {t('tasks.uploadReport', 'Upload Report')}
                    </Button>
                  </Upload>
                )}
              </div>
              {reports.length === 0 ? (
                <Typography.Text type="secondary" italic>
                  {t('tasks.noReports', 'No reports submitted yet')}
                </Typography.Text>
              ) : (
                <div style={{ maxHeight: '150px', overflowY: 'auto' }}>
                  {reports.map((report) => (
                    <div key={report.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <a 
                        href={`http://localhost:8080${report.fileUrl}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <FileOutlined /> {report.fileName}
                      </a>
                      <span style={{ fontSize: 11, color: '#888' }}>
                        {new Date(report.uploadedAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <Form.Item>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              {isEmployee ? (
                <Button type="primary" onClick={() => setIsModalVisible(false)}>{t('common.close', 'Close')}</Button>
              ) : (
                <>
                  <Button onClick={() => setIsModalVisible(false)}>{t('common.cancel')}</Button>
                  <Button type="primary" htmlType="submit">{t('common.confirm')}</Button>
                </>
              )}
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default TasksPage;
