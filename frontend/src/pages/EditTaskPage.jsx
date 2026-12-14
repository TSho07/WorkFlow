import React, { useState, useEffect } from 'react';
import { Form, Input, Select, Button, Slider, Upload, message, Space, Card, Typography, Row, Col, Avatar, Dropdown, Modal, Tabs, Timeline, DatePicker, Skeleton, Tooltip } from 'antd';
import { ArrowLeftOutlined, UploadOutlined, FileOutlined, MoreOutlined, EditOutlined, DeleteOutlined, CalendarOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import taskService from '../services/task.service';
import projectService from '../services/project.service';
import authService from '../services/auth.service';
import api from '../services/api';
import dayjs from 'dayjs';
import PageHeader from '../components/ui/PageHeader';
import { StatusBadge, PriorityBadge } from '../components/ui/StatusBadge';
import AutoAssignPreviewPanel from '../components/AutoAssignPreviewPanel';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

const EditTaskPage = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const watchedAssigneeId = Form.useWatch('assigneeId', form);
  
  const [task, setTask] = useState(null);
  const [projects, setProjects] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [comments, setComments] = useState([]);
  const [newCommentContent, setNewCommentContent] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentContent, setEditCommentContent] = useState('');

  const [activities, setActivities] = useState([]);
  const [autoAssignPreview, setAutoAssignPreview] = useState(null);
  const [loadingAutoAssign, setLoadingAutoAssign] = useState(false);

  const user = authService.getCurrentUser();
  const isHead = user?.role === 'ROLE_HEAD';
  const isManager = user?.role === 'ROLE_MANAGER';
  const isEmployee = user?.role === 'ROLE_EMPLOYEE';

  const fetchComments = async () => {
    try {
      const res = await taskService.getComments(id);
      setComments(res.data);
    } catch (err) {
      console.error('Could not load comments', err);
    }
  };

  const fetchActivities = async () => {
    try {
      const res = await taskService.getActivities(id);
      setActivities(res.data);
    } catch (err) {
      console.error('Could not load activities', err);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const projectsRes = await projectService.getAllProjects();
        setProjects(projectsRes.data);

        const taskRes = await taskService.getTaskById(id);
        const taskData = taskRes.data;
        setTask(taskData);

        form.setFieldsValue({
          ...taskData,
          projectId: taskData.project?.id,
          assigneeId: taskData.assignee?.id,
          dueDate: taskData.dueDate ? dayjs(taskData.dueDate) : null
        });

        try {
          const reportsRes = await taskService.getReports(id);
          setReports(reportsRes.data);
        } catch (err) {
          console.error('Could not load reports', err);
        }

        await fetchComments();
        await fetchActivities();
      } catch {
        message.error(t('tasks.loadFailed', 'Could not load task details'));
        navigate('/tasks');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id, form, navigate, t]);

  const onFinish = async (values) => {
    setSubmitting(true);
    try {
      const taskData = {
        ...values,
        assignee: values.assigneeId ? { id: values.assigneeId } : null,
        dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : null,
      };
      delete taskData.assigneeId;

      await taskService.updateTask(id, taskData);
      message.success(t('tasks.taskUpdatedSuccess'));
      await fetchActivities();
      navigate('/tasks');
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuggestAssignee = async () => {
    if (!task?.project?.id) return;
    setLoadingAutoAssign(true);
    try {
      const payload = {
        title: form.getFieldValue('title') || task.title,
        description: form.getFieldValue('description') || task.description,
        priority: form.getFieldValue('priority') || task.priority || 'MEDIUM',
        dueDate: form.getFieldValue('dueDate') ? form.getFieldValue('dueDate').format('YYYY-MM-DD') : task.dueDate,
        includeManagers: false,
      };
      const res = await taskService.previewAutoAssign(task.project.id, payload);
      setAutoAssignPreview(res.data);
      if (res.data?.selectedCandidate) {
        form.setFieldsValue({ assigneeId: res.data.selectedCandidate.userId });
        message.success(`Đề xuất: ${res.data.selectedCandidate.fullName} (${res.data.selectedCandidate.totalScore}đ)`);
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Không thể chạy thuật toán gợi ý');
    } finally {
      setLoadingAutoAssign(false);
    }
  };

  const handleSendComment = async () => {
    if (!newCommentContent.trim()) return;
    try {
      await taskService.createComment(id, newCommentContent);
      setNewCommentContent('');
      message.success(t('tasks.commentAddedSuccess', 'Đã gửi bình luận'));
      await fetchComments();
      await fetchActivities();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    }
  };

  const handleStartEditComment = (comment) => {
    setEditingCommentId(comment.id);
    setEditCommentContent(comment.content);
  };

  const handleCancelEditComment = () => {
    setEditingCommentId(null);
    setEditCommentContent('');
  };

  const handleSaveEditComment = async (commentId) => {
    if (!editCommentContent.trim()) return;
    try {
      await taskService.updateComment(commentId, editCommentContent);
      setEditingCommentId(null);
      setEditCommentContent('');
      message.success(t('tasks.commentUpdatedSuccess', 'Đã cập nhật bình luận'));
      await fetchComments();
      await fetchActivities();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    }
  };

  const handleDeleteComment = (commentId) => {
    Modal.confirm({
      title: t('common.deleteConfirmTitle', 'Xác nhận xóa bình luận'),
      content: t('tasks.deleteCommentConfirm', 'Bình luận này sẽ bị xóa vĩnh viễn.'),
      okText: t('common.delete'),
      okType: 'danger',
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await taskService.deleteComment(commentId);
          message.success(t('tasks.commentDeletedSuccess', 'Đã xóa bình luận'));
          await fetchComments();
          await fetchActivities();
        } catch (error) {
          message.error(error.response?.data?.message || t('common.error'));
        }
      }
    });
  };

  const canEditComment = (comment) => comment.userId === user?.id;

  const canDeleteComment = (comment) => {
    if (comment.userId === user?.id) return true;
    if (isHead) return true;
    if (isManager) {
      const currentProjectId = task?.project?.id;
      const currentProject = projects.find(p => p.id === currentProjectId);
      return currentProject?.members?.some(m => m.id === user?.id);
    }
    return false;
  };

  const getCommentMenu = (comment) => {
    const items = [];
    if (canEditComment(comment)) {
      items.push({
        key: 'edit',
        label: t('common.edit'),
        icon: <EditOutlined />,
        onClick: () => handleStartEditComment(comment)
      });
    }
    if (canDeleteComment(comment)) {
      items.push({
        key: 'delete',
        label: t('common.delete'),
        icon: <DeleteOutlined />,
        danger: true,
        onClick: () => handleDeleteComment(comment.id)
      });
    }
    return { items };
  };

  if (loading) {
    return (
      <div style={{ padding: 'var(--space-4)' }}>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  const currentProjectId = task?.project?.id;
  const currentProject = projects.find(p => p.id === currentProjectId);
  const sortedMembers = (() => {
    if (!currentProject || !currentProject.members) return [];
    const roleWeight = { ROLE_HEAD: 1, ROLE_MANAGER: 2, ROLE_EMPLOYEE: 3 };
    return [...currentProject.members]
      .filter(m => m.role !== 'ROLE_ADMIN')
      .sort((a, b) => (roleWeight[a.role] || 99) - (roleWeight[b.role] || 99));
  })();

  const tabItems = [
    {
      key: 'comments',
      label: <span style={{ fontSize: 13, fontWeight: 600 }}>{t('tasks.comments', 'Trao đổi')} ({comments.length})</span>,
      children: (
        <div style={{ paddingTop: 8 }}>
          <div style={{ maxHeight: 360, overflowY: 'auto', marginBottom: 16, paddingRight: 4 }}>
            {comments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                {t('tasks.noComments', 'Chưa có trao đổi nào.')}
              </div>
            ) : (
              comments.map((comment) => {
                const showMenu = canEditComment(comment) || canDeleteComment(comment);
                return (
                  <div 
                    key={comment.id} 
                    style={{ 
                      display: 'flex', 
                      gap: 10, 
                      padding: '10px 0', 
                      borderBottom: '1px solid var(--border-subtle)' 
                    }}
                  >
                    <Avatar size={24} style={{ backgroundColor: 'var(--zinc-800)', color: '#fff', fontSize: 11, fontWeight: 600, borderRadius: 4, flexShrink: 0, marginTop: 2 }}>
                      {comment.userFullName ? comment.userFullName[0].toUpperCase() : 'U'}
                    </Avatar>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Space size={6}>
                          <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{comment.userFullName}</span>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {dayjs(comment.createdAt).format('DD/MM HH:mm')}
                          </span>
                        </Space>
                        {showMenu && editingCommentId !== comment.id && (
                          <Dropdown menu={getCommentMenu(comment)} trigger={['click']}>
                            <Button type="text" size="small" icon={<MoreOutlined />} />
                          </Dropdown>
                        )}
                      </div>
                      
                      <div style={{ marginTop: 4 }}>
                        {editingCommentId === comment.id ? (
                          <div>
                            <TextArea 
                              rows={2} 
                              value={editCommentContent} 
                              onChange={(e) => setEditCommentContent(e.target.value)} 
                              style={{ marginBottom: 8 }}
                            />
                            <Space size={6}>
                              <Button type="primary" size="small" onClick={() => handleSaveEditComment(comment.id)}>
                                {t('common.save')}
                              </Button>
                              <Button size="small" onClick={handleCancelEditComment}>
                                {t('common.cancel')}
                              </Button>
                            </Space>
                          </div>
                        ) : (
                          <div style={{ whiteSpace: 'pre-line', fontSize: 13, color: 'var(--text-secondary)' }}>{comment.content}</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--border-default)', paddingTop: 12 }}>
            <TextArea
              rows={3}
              placeholder={t('tasks.commentPlaceholder', 'Nhập nội dung trao đổi...')}
              value={newCommentContent}
              onChange={(e) => setNewCommentContent(e.target.value)}
              style={{ marginBottom: 8 }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button 
                type="primary" 
                onClick={handleSendComment}
                disabled={!newCommentContent.trim()}
              >
                {t('tasks.sendComment', 'Gửi bình luận')}
              </Button>
            </div>
          </div>
        </div>
      )
    },
    {
      key: 'activities',
      label: <span style={{ fontSize: 13, fontWeight: 600 }}>{t('tasks.activities', 'Lịch sử')}</span>,
      children: (
        <div style={{ maxHeight: 460, overflowY: 'auto', paddingTop: 16, paddingRight: 4 }}>
          {activities.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>
              {t('tasks.noActivities', 'Chưa có lịch sử hoạt động.')}
            </div>
          ) : (
            <Timeline 
              items={activities.map(act => {
                let color = 'gray';
                const actionStr = act.action || '';
                const parts = actionStr.split('|||');
                const key = parts[0];
                let displayAction = actionStr;

                switch (key) {
                  case 'TASK_CREATED': displayAction = t('activities.taskCreated', 'đã tạo công việc này'); color = 'green'; break;
                  case 'TASK_ASSIGNED': displayAction = t('activities.taskAssigned', { user: parts[1], defaultValue: `đã phân công cho ${parts[1]}` }); color = 'blue'; break;
                  case 'TASK_UPDATED': displayAction = t('activities.taskUpdated', 'đã chỉnh sửa thông tin công việc'); break;
                  case 'STATUS_CHANGED': displayAction = t('activities.statusChanged', { status: t(`status.${parts[1]}`), defaultValue: `đã đổi trạng thái thành ${t(`status.${parts[1]}`)}` }); color = 'blue'; break;
                  case 'ASSIGNEE_CHANGED': displayAction = t('activities.assigneeChanged', { old: parts[1], new: parts[2], defaultValue: `đã chuyển giao từ ${parts[1]} sang ${parts[2]}` }); color = 'blue'; break;
                  case 'PROGRESS_UPDATED': displayAction = t('activities.progressUpdated', { progress: parts[1], defaultValue: `đã cập nhật tiến độ ${parts[1]}%` }); color = 'green'; break;
                  case 'REPORT_UPLOADED': displayAction = t('activities.reportUploaded', { file: parts[1], defaultValue: `đã tải lên báo cáo ${parts[1]}` }); color = 'orange'; break;
                  case 'COMMENT_ADDED': displayAction = t('activities.commentAdded', 'đã bình luận'); color = 'gray'; break;
                  case 'COMMENT_UPDATED': displayAction = t('activities.commentUpdated', 'đã sửa bình luận'); color = 'gray'; break;
                  case 'COMMENT_DELETED': displayAction = t('activities.commentDeleted', 'đã xóa bình luận'); color = 'red'; break;
                  default: break;
                }
                
                return {
                  color,
                  children: (
                    <div style={{ fontSize: 13 }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{act.userFullName}</strong>{' '}
                      <span style={{ color: 'var(--text-secondary)' }}>{displayAction}</span>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                        {dayjs(act.timestamp).format('DD/MM/YYYY HH:mm')}
                      </div>
                    </div>
                  )
                };
              })}
            />
          )}
        </div>
      )
    }
  ];

  return (
    <section aria-label={t('tasks.editTask')}>
      <PageHeader
        title={task?.title || t('tasks.editTask')}
        subtitle={`${t('tasks.project')}: ${task?.project?.name || '—'}`}
        badge={
          <Space size={6}>
            {task?.status && <StatusBadge status={task.status} />}
            {task?.priority && <PriorityBadge priority={task.priority} />}
          </Space>
        }
        extra={
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/tasks')}
          >
            {t('common.back', 'Quay lại')}
          </Button>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Card title={t('tasks.editTask')}>
              <Form form={form} layout="vertical" onFinish={onFinish}>
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item label={t('tasks.project')}>
                      <Input value={task?.project?.name} disabled />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item label={t('tasks.assignee')}>
                      <Space.Compact style={{ width: '100%' }}>
                        <Form.Item name="assigneeId" noStyle rules={[{ required: true, message: t('tasks.requiredAssignee', 'Vui lòng chọn người phân công') }]}>
                          <Select 
                            placeholder={t('tasks.chooseEmployee')}
                            disabled={isEmployee}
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
                          disabled={isEmployee}
                          style={{ flexShrink: 0 }}
                          onClick={() => {
                            form.setFieldsValue({ assigneeId: user?.id });
                          }}
                        >
                          {t('tasks.assignToMe', 'Giao cho tôi')}
                        </Button>
                        {(isHead || isManager) && (
                          <Tooltip title="Tự động phân tích và chọn nhân viên phù hợp nhất">
                            <Button
                              type="default"
                              htmlType="button"
                              icon={<ThunderboltOutlined />}
                              loading={loadingAutoAssign}
                              style={{ flexShrink: 0 }}
                              onClick={handleSuggestAssignee}
                            >
                              Tự động
                            </Button>
                          </Tooltip>
                        )}
                      </Space.Compact>
                    </Form.Item>
                  </Col>
                </Row>

                {autoAssignPreview && (
                  <AutoAssignPreviewPanel
                    result={autoAssignPreview}
                    selectedUserId={watchedAssigneeId}
                    onSelectCandidate={(uid) => form.setFieldsValue({ assigneeId: uid })}
                  />
                )}

                <Form.Item name="title" label={t('tasks.name')} rules={[{ required: true, message: t('tasks.requiredTitle') }]}>
                  <Input disabled={isEmployee} />
                </Form.Item>

                <Form.Item name="description" label={t('tasks.desc')}>
                  <TextArea rows={4} disabled={isEmployee} />
                </Form.Item>

                <Row gutter={16}>
                  <Col xs={24} sm={8}>
                    <Form.Item name="status" label={t('tasks.status')} rules={[{ required: true }]}>
                      <Select 
                        disabled={isEmployee} 
                        onChange={(value) => {
                          if (value === 'CLOSED') {
                            setTask(prev => ({ ...prev, progress: 100 }));
                          }
                        }}
                      >
                        <Option value="NEW">{t('status.NEW')}</Option>
                        <Option value="IN_PROGRESS">{t('status.IN_PROGRESS')}</Option>
                        <Option value="CLOSED">{t('status.CLOSED')}</Option>
                        <Option value="CANCELLED">{t('status.CANCELLED')}</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={8}>
                    <Form.Item name="priority" label={t('tasks.priority', 'Ưu tiên')} rules={[{ required: true }]}>
                      <Select disabled={isEmployee}>
                        <Option value="HIGH">{t('tasks.priorityHigh', 'Cao')}</Option>
                        <Option value="MEDIUM">{t('tasks.priorityMedium', 'Trung bình')}</Option>
                        <Option value="LOW">{t('tasks.priorityLow', 'Thấp')}</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={8}>
                    <Form.Item name="dueDate" label={t('tasks.dueDate', 'Hạn hoàn thành')}>
                      <DatePicker
                        style={{ width: '100%' }}
                        disabled={isEmployee}
                        format="DD/MM/YYYY"
                        placeholder={t('tasks.selectDueDate', 'Chọn ngày...')}
                        disabledDate={(current) => current && current < dayjs().startOf('day')}
                      />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item label={t('tasks.progress', 'Tiến độ thực hiện')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Slider
                      min={0}
                      max={100}
                      value={task?.progress || 0}
                      disabled={task?.status === 'CLOSED' || (isEmployee && !projects.some(p => p.id === task?.project?.id))}
                      onChange={(val) => setTask({ ...task, progress: val })}
                      onAfterChange={async (val) => {
                        try {
                          await taskService.updateProgress(task.id, val);
                          message.success(t('tasks.progressUpdatedSuccess', 'Đã cập nhật tiến độ'));
                          await fetchActivities();
                        } catch (error) {
                          message.error(error.response?.data?.message || t('common.error'));
                          setTask(prev => ({ ...prev, progress: task.progress }));
                        }
                      }}
                      style={{ flex: 1, margin: 0 }}
                    />
                    <span style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)', minWidth: 42, textAlign: 'right' }}>
                      {task?.progress || 0}%
                    </span>
                  </div>
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, marginTop: 16 }}>
                  <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                    <Button onClick={() => navigate('/tasks')}>
                      {t('common.cancel')}
                    </Button>
                    <Button type="primary" htmlType="submit" loading={submitting}>
                      {t('common.save', 'Lưu thay đổi')}
                    </Button>
                  </Space>
                </Form.Item>
              </Form>
            </Card>

            <Card 
              title={t('tasks.submittedReports', 'Tài liệu & Báo cáo đính kèm')}
              extra={
                (!isEmployee || projects.some(p => p.id === task?.project?.id)) && (
                  <Upload
                    customRequest={async ({ file, onSuccess, onError }) => {
                      const formData = new FormData();
                      formData.append('file', file);
                      try {
                        const response = await api.post(`tasks/${task.id}/reports`, formData, {
                          headers: { 'Content-Type': 'multipart/form-data' }
                        });
                        onSuccess(response.data);
                        message.success(t('tasks.uploadSuccess', 'Đã tải lên báo cáo'));
                        const res = await taskService.getReports(task.id);
                        setReports(res.data);
                        const updatedTaskRes = await taskService.getTaskById(task.id);
                        setTask(updatedTaskRes.data);
                        await fetchActivities();
                      } catch (err) {
                        onError(err);
                        message.error(err.response?.data?.message || t('tasks.uploadFailed', 'Tải lên thất bại'));
                      }
                    }}
                    showUploadList={false}
                  >
                    <Button icon={<UploadOutlined />} size="small">
                      {t('tasks.uploadReport', 'Tải tệp lên')}
                    </Button>
                  </Upload>
                )
              }
            >
              {reports.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                  {t('tasks.noReports', 'Chưa có báo cáo nào được tải lên.')}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {reports.map((report) => (
                    <div 
                      key={report.id} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px', 
                        background: 'var(--bg-subtle)', 
                        borderRadius: 6, 
                        border: '1px solid var(--border-default)' 
                      }}
                    >
                      <a 
                        href={`http://localhost:8080${report.fileUrl}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500, fontSize: 13, color: 'var(--text-primary)' }}
                      >
                        <FileOutlined style={{ color: 'var(--text-muted)' }} /> {report.fileName}
                      </a>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {dayjs(report.uploadedAt).format('DD/MM/YYYY HH:mm')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </Space>
        </Col>

        <Col xs={24} lg={9}>
          <Card style={{ height: '100%' }}>
            <Tabs defaultActiveKey="comments" items={tabItems} size="small" />
          </Card>
        </Col>
      </Row>
    </section>
  );
};

export default EditTaskPage;
