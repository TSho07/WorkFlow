import React, { useState, useEffect } from 'react';
import { Form, Input, Select, Button, Slider, Upload, message, Space, Card, Typography, Row, Col, Progress, Avatar, Dropdown, Modal, Tabs, Timeline, DatePicker } from 'antd';
import { ArrowLeftOutlined, UploadOutlined, FileOutlined, SaveOutlined, MoreOutlined, EditOutlined, DeleteOutlined, SendOutlined, PlusOutlined, CalendarOutlined, UpOutlined, DownOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import taskService from '../services/task.service';
import projectService from '../services/project.service';
import authService from '../services/auth.service';
import api from '../services/api';
import dayjs from 'dayjs';

const { TextArea } = Input;
const { Option } = Select;
const { Title, Text } = Typography;

const EditTaskPage = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  
  const [task, setTask] = useState(null);
  const [projects, setProjects] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isFormCollapsed, setIsFormCollapsed] = useState(false);

  // States for comments
  const [comments, setComments] = useState([]);
  const [newCommentContent, setNewCommentContent] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentContent, setEditCommentContent] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  // States for activities
  const [activities, setActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);


  const user = authService.getCurrentUser();
  const isHead = user?.role === 'ROLE_HEAD';
  const isManager = user?.role === 'ROLE_MANAGER';
  const isEmployee = user?.role === 'ROLE_EMPLOYEE';

  const fetchComments = async () => {
    setLoadingComments(true);
    try {
      const res = await taskService.getComments(id);
      setComments(res.data);
    } catch (err) {
      console.error("Could not load comments", err);
    } finally {
      setLoadingComments(false);
    }
  };

  const fetchActivities = async () => {
    setLoadingActivities(true);
    try {
      const res = await taskService.getActivities(id);
      setActivities(res.data);
    } catch (err) {
      console.error("Could not load activities", err);
    } finally {
      setLoadingActivities(false);
    }
  };


  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        // Fetch projects to get list of employees for assignee dropdown
        const projectsRes = await projectService.getAllProjects();
        setProjects(projectsRes.data);

        // Fetch task details
        const taskRes = await taskService.getTaskById(id);
        const taskData = taskRes.data;
        setTask(taskData);

        // Set form values
        form.setFieldsValue({
          ...taskData,
          projectId: taskData.project?.id,
          assigneeId: taskData.assignee?.id,
          dueDate: taskData.dueDate ? dayjs(taskData.dueDate) : null
        });

        // Fetch reports
        try {
          const reportsRes = await taskService.getReports(id);
          setReports(reportsRes.data);
        } catch (err) {
          console.error("Could not load reports", err);
        }

        // Fetch comments and activities
        await fetchComments();
        await fetchActivities();
      } catch (error) {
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
        // Chuyển dayjs object thành chuỗi ISO trước khi gửi API
        dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : null,
      };
      delete taskData.assigneeId;

      await taskService.updateTask(id, taskData);
      message.success(t('tasks.taskUpdatedSuccess'));
      
      // Refresh activities after update
      await fetchActivities();
      navigate('/tasks');
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };


  // Comments functions
  const handleSendComment = async () => {
    if (!newCommentContent.trim()) return;
    try {
      await taskService.createComment(id, newCommentContent);
      setNewCommentContent('');
      message.success(t('tasks.commentAddedSuccess', 'Comment added successfully!'));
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
      message.success(t('tasks.commentUpdatedSuccess', 'Comment updated successfully!'));
      await fetchComments();
      await fetchActivities();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    }
  };

  const handleDeleteComment = (commentId) => {
    Modal.confirm({
      title: t('common.deleteConfirmTitle', 'Are you sure you want to delete this?'),
      content: t('tasks.deleteCommentConfirm', 'This comment will be permanently deleted.'),
      okText: t('common.confirm'),
      okType: 'danger',
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await taskService.deleteComment(commentId);
          message.success(t('tasks.commentDeletedSuccess', 'Comment deleted successfully!'));
          await fetchComments();
          await fetchActivities();
        } catch (error) {
          message.error(error.response?.data?.message || t('common.error'));
        }
      }
    });
  };

  const canEditComment = (comment) => {
    return comment.userId === user?.id;
  };

  const canDeleteComment = (comment) => {
    if (comment.userId === user?.id) return true;
    if (isHead) return true;
    if (isManager) {
      const currentProjectId = task?.project?.id;
      const currentProject = projects.find(p => p.id === currentProjectId);
      const isMember = currentProject?.members?.some(m => m.id === user?.id);
      return isMember;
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
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
        <Progress type="circle" percent={50} status="active" showInfo={false} />
      </div>
    );
  }

  // Find members of current project and sort: Head > Manager > Employee
  const currentProjectId = task?.project?.id;
  const currentProject = projects.find(p => p.id === currentProjectId);
  const sortedMembers = (() => {
    if (!currentProject || !currentProject.members) return [];
    const roleWeight = {
      'ROLE_HEAD': 1,
      'ROLE_MANAGER': 2,
      'ROLE_EMPLOYEE': 3
    };
    return [...currentProject.members]
      .filter(m => m.role !== 'ROLE_ADMIN')
      .sort((a, b) => (roleWeight[a.role] || 99) - (roleWeight[b.role] || 99));
  })();


  // Define contents of Tabs
  const tabItems = [
    {
      key: 'comments',
      label: <span style={{ fontSize: '15px', fontWeight: 'bold' }}>{t('tasks.comments', 'Trao đổi vướng mắc')}</span>,
      children: (
        <div style={{ paddingTop: '12px' }}>
          {/* Comment list */}
          <div style={{ maxHeight: '350px', overflowY: 'auto', marginBottom: '20px', paddingRight: '8px' }}>
            {comments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0' }}>
                <Text type="secondary" italic>
                  {t('tasks.noComments', 'Chưa có trao đổi nào.')}
                </Text>
              </div>
            ) : (
              comments.map((comment) => {
                const showMenu = canEditComment(comment) || canDeleteComment(comment);
                return (
                  <div 
                    key={comment.id} 
                    style={{ 
                      display: 'flex', 
                      gap: '12px', 
                      padding: '12px 0', 
                      borderBottom: '1px solid #f1f3f5' 
                    }}
                  >
                    <Avatar style={{ backgroundColor: '#1890ff', verticalAlign: 'middle' }}>
                      {comment.userFullName ? comment.userFullName[0].toUpperCase() : 'U'}
                    </Avatar>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Space size={8}>
                          <Text strong>{comment.userFullName}</Text>
                          <Text type="secondary" style={{ fontSize: '11px' }}>
                            {new Date(comment.createdAt).toLocaleString()}
                          </Text>
                        </Space>
                        {showMenu && editingCommentId !== comment.id && (
                          <Dropdown menu={getCommentMenu(comment)} trigger={['click']}>
                            <Button type="text" size="small" icon={<MoreOutlined />} />
                          </Dropdown>
                        )}
                      </div>
                      
                      <div style={{ marginTop: '6px' }}>
                        {editingCommentId === comment.id ? (
                          <div>
                            <TextArea 
                              rows={2} 
                              value={editCommentContent} 
                              onChange={(e) => setEditCommentContent(e.target.value)} 
                              style={{ marginBottom: 8 }}
                            />
                            <Space>
                              <Button type="primary" size="small" onClick={() => handleSaveEditComment(comment.id)}>
                                {t('common.save')}
                              </Button>
                              <Button size="small" onClick={handleCancelEditComment}>
                                {t('common.cancel')}
                              </Button>
                            </Space>
                          </div>
                        ) : (
                          <Text style={{ whiteSpace: 'pre-line' }}>{comment.content}</Text>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Add comment form */}
          <div style={{ borderTop: '1px solid #f1f3f5', paddingTop: '16px' }}>
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <TextArea
                rows={3}
                placeholder={t('tasks.commentPlaceholder', 'Nhập nội dung trao đổi...')}
                value={newCommentContent}
                onChange={(e) => setNewCommentContent(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button 
                  type="primary" 
                  icon={<SendOutlined />} 
                  onClick={handleSendComment}
                  disabled={!newCommentContent.trim()}
                >
                  {t('tasks.sendComment', 'Gửi trao đổi')}
                </Button>
              </div>
            </Space>
          </div>
        </div>
      )
    },
    {
      key: 'activities',
      label: <span style={{ fontSize: '15px', fontWeight: 'bold' }}>{t('tasks.activities', 'Lịch sử hoạt động')}</span>,
      children: (
        <div style={{ maxHeight: '500px', overflowY: 'auto', paddingTop: '20px', paddingRight: '8px' }}>
          {activities.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '35px 0' }}>
              <Text type="secondary" italic>
                {t('tasks.noActivities', 'Chưa có lịch sử hoạt động nào.')}
              </Text>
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
                  case 'TASK_ASSIGNED': displayAction = t('activities.taskAssigned', { user: parts[1], defaultValue: `đã phân công công việc cho ${parts[1]}` }); color = 'blue'; break;
                  case 'TASK_UPDATED': displayAction = t('activities.taskUpdated', 'đã chỉnh sửa thông tin công việc'); break;
                  case 'STATUS_CHANGED': displayAction = t('activities.statusChanged', { status: t(`status.${parts[1]}`), defaultValue: `đã thay đổi trạng thái thành ${t(`status.${parts[1]}`)}` }); color = 'cyan'; break;
                  case 'ASSIGNEE_CHANGED': displayAction = t('activities.assigneeChanged', { old: parts[1], new: parts[2], defaultValue: `đã thay đổi phân công từ ${parts[1]} sang ${parts[2]}` }); color = 'blue'; break;
                  case 'PROGRESS_UPDATED': displayAction = t('activities.progressUpdated', { progress: parts[1], defaultValue: `đã cập nhật tiến độ thành ${parts[1]}%` }); color = 'green'; break;
                  case 'REPORT_UPLOADED': displayAction = t('activities.reportUploaded', { file: parts[1], defaultValue: `đã nộp báo cáo ${parts[1]}` }); color = 'orange'; break;
                  case 'COMMENT_ADDED': displayAction = t('activities.commentAdded', 'đã thêm ý kiến trao đổi'); color = 'blue'; break;
                  case 'COMMENT_UPDATED': displayAction = t('activities.commentUpdated', 'đã chỉnh sửa ý kiến trao đổi'); color = 'blue'; break;
                  case 'COMMENT_DELETED': displayAction = t('activities.commentDeleted', 'đã xóa một ý kiến trao đổi'); color = 'red'; break;
                  default: 
                    if (actionStr.includes('tạo')) color = 'green';
                    else if (actionStr.includes('phân công')) color = 'blue';
                    else if (actionStr.includes('báo cáo')) color = 'orange';
                    else if (actionStr.includes('trạng thái')) color = 'cyan';
                }
                
                return {
                  color: color,
                  children: (
                    <div>
                      <Text strong>{act.userFullName}</Text>{' '}
                      <Text>{displayAction}</Text>
                      <div style={{ fontSize: '11px', color: '#868e96', marginTop: '4px' }}>
                        {new Date(act.timestamp).toLocaleString()}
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
    <div style={{ padding: '24px', width: '100%' }}>
      <Button 
        type="link" 
        icon={<ArrowLeftOutlined />} 
        onClick={() => navigate('/tasks')} 
        style={{ marginBottom: 16, paddingLeft: 0 }}
      >
        {t('common.back', 'Back to Tasks')}
      </Button>

      <Row gutter={[24, 24]}>
        {/* Left Column - Task Information Form & Comments/Activities Tabs */}
        <Col xs={24} lg={16}>
          <Space direction="vertical" size={24} style={{ width: '100%' }}>
            
            {/* Task Edit Form Card */}
            <Card 
              title={
                <Space direction="vertical" size={2}>
                  <Title level={3} style={{ margin: 0 }}>
                    {t('tasks.editTask')}
                  </Title>
                  <Text type="secondary">{task?.title}</Text>
                </Space>
              }
              extra={
                <Button 
                  type="text" 
                  icon={isFormCollapsed ? <DownOutlined /> : <UpOutlined />} 
                  onClick={() => setIsFormCollapsed(!isFormCollapsed)}
                />
              }
              bordered={false}
              className="glass-card"
              style={{ boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05)', borderRadius: '12px' }}
            >
              <Form form={form} layout="vertical" onFinish={onFinish}>
                <div style={{ 
                  maxHeight: isFormCollapsed ? 0 : '1000px', 
                  opacity: isFormCollapsed ? 0 : 1, 
                  overflow: 'hidden', 
                  transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                  transformOrigin: 'top'
                }}>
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
                            type="primary" 
                            htmlType="button"
                            disabled={isEmployee}
                            style={{ flexShrink: 0 }}
                            onClick={() => {
                              form.setFieldsValue({ assigneeId: user?.id });
                            }}
                          >
                            {t('tasks.assignToMe', 'Phân công cho tôi')}
                          </Button>
                        </Space.Compact>
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item name="title" label={t('tasks.name')} rules={[{ required: true, message: t('tasks.requiredTitle') }]}>
                    <Input disabled={isEmployee} />
                  </Form.Item>

                  <Form.Item name="description" label={t('tasks.desc')}>
                    <TextArea rows={5} disabled={isEmployee} />
                  </Form.Item>
                </div>
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item name="priority"  label={t('tasks.priority', 'Priority')} rules={[{ required: true }]}>
                      <Select disabled={isEmployee}>
                        <Option value="HIGH">{t('tasks.priorityHigh', 'High')}</Option>
                        <Option value="MEDIUM">{t('tasks.priorityMedium', 'Medium')}</Option>
                        <Option value="LOW">{t('tasks.priorityLow', 'Low')}</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item label={t('tasks.progress', 'Progress')}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Slider
                          min={0}
                          max={100}
                          value={task?.progress || 0}
                          disabled={task?.status === 'CLOSED' || (isEmployee && !projects.some(p => p.id === task?.project?.id))}
                          onChange={(val) => {
                            setTask({ ...task, progress: val });
                          }}
                          onAfterChange={async (val) => {
                            try {
                              await taskService.updateProgress(task.id, val);
                              message.success(t('tasks.progressUpdatedSuccess', 'Progress updated successfully!'));
                              // Refresh activities after progress update
                              await fetchActivities();
                            } catch (error) {
                              message.error(error.response?.data?.message || t('common.error'));
                              setTask(prev => ({ ...prev, progress: task.progress }));
                            }
                          }}
                          style={{ flex: 1 }}
                        />
                        <span style={{ fontSize: '14px', fontWeight: 'bold', minWidth: '40px', textAlign: 'right' }}>
                          {task?.progress || 0}%
                        </span>
                      </div>
                    </Form.Item>
                  </Col>
                </Row>
                <Row gutter={16}>
                  {!isFormCollapsed && (
                    <Col xs={24} sm={12}>
                      <Form.Item
                        noStyle
                        shouldUpdate={(prevValues, currentValues) => prevValues.assigneeId !== currentValues.assigneeId}
                      >
                        {({ getFieldValue }) => {
                          return (
                            <Form.Item 
                              name="status" 
                              label={t('tasks.status')} 
                              rules={[{ required: true }]}
                            >
                              <Select 
                                disabled={isEmployee} 
                                style={{ width: '100%' }}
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
                          );
                        }}
                      </Form.Item>
                    </Col>
                  )}
                </Row>

                <Row gutter={16}>
                  <Col xs={24} sm={12}>
                    <Form.Item name="dueDate" label={<Space><CalendarOutlined />{t('tasks.dueDate', 'Hạn hoàn thành')}</Space>}>
                      <DatePicker
                        style={{ width: '100%' }}
                        disabled={isEmployee}
                        format="DD/MM/YYYY"
                        placeholder={t('tasks.selectDueDate', 'Chọn hạn hoàn thành...')}
                        disabledDate={(current) => current && current < dayjs().startOf('day')}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    {task?.dueDate && (() => {
                      const due = dayjs(task.dueDate);
                      const today = dayjs();
                      const daysLeft = due.diff(today, 'day');
                      const isOverdue = daysLeft < 0;
                      const isUrgent = daysLeft >= 0 && daysLeft <= 3;
                      const color = isOverdue ? '#ef4444' : isUrgent ? '#f97316' : '#10b981';
                      const label = isOverdue
                        ? t('tasks.overdueDays', { count: Math.abs(daysLeft), defaultValue: `Trễ ${Math.abs(daysLeft)} ngày` })
                        : daysLeft === 0 ? t('tasks.dueToday', { defaultValue: 'Hôm nay là deadline!' })
                        : t('tasks.daysLeft', { count: daysLeft, defaultValue: `Còn ${daysLeft} ngày` });
                      return (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '10px 14px',
                          background: isOverdue ? '#fff1f0' : isUrgent ? '#fff7e6' : '#f0fdf4',
                          borderRadius: 8,
                          border: `1px solid ${isOverdue ? '#ffa39e' : isUrgent ? '#ffd591' : '#bbf7d0'}`,
                          marginTop: 28,
                        }}>
                          <CalendarOutlined style={{ color, fontSize: 16 }} />
                          <span style={{ color, fontWeight: 700, fontSize: 13 }}>{label}</span>
                        </div>
                      );
                    })()}
                  </Col>
                </Row>

                <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
                  <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                    <Button onClick={() => navigate('/tasks')}>
                      {t('common.cancel')}
                    </Button>
                    <Button type="primary" htmlType="submit" loading={submitting} icon={<SaveOutlined />}>
                      {t('common.confirm')}
                    </Button>
                  </Space>
                </Form.Item>
              </Form>
            </Card>

            {/* Submitted Reports Card */}
            <Card 
              title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <Typography.Text strong style={{ fontSize: '16px' }}>
                    {t('tasks.submittedReports', 'Submitted Reports')}
                  </Typography.Text>
                  {(!isEmployee || projects.some(p => p.id === task?.project?.id)) && (
                    <Upload
                      customRequest={async ({ file, onSuccess, onError }) => {
                        const formData = new FormData();
                        formData.append('file', file);
                        try {
                          const response = await api.post(`tasks/${task.id}/reports`, formData, {
                            headers: {
                              'Content-Type': 'multipart/form-data'
                            }
                          });
                          onSuccess(response.data);
                          message.success(t('tasks.uploadSuccess', 'Report uploaded successfully!'));
                          const res = await taskService.getReports(task.id);
                          setReports(res.data);
                          
                          const updatedTaskRes = await taskService.getTaskById(task.id);
                          setTask(updatedTaskRes.data);
                          
                          // Refresh activities after upload report
                          await fetchActivities();
                        } catch (err) {
                          onError(err);
                          message.error(err.response?.data?.message || t('tasks.uploadFailed', 'Failed to upload report!'));
                        }
                      }}
                      showUploadList={false}
                    >
                      <Button icon={<UploadOutlined />} type="primary" ghost size="small">
                        {t('tasks.uploadReport', 'Upload')}
                      </Button>
                    </Upload>
                  )}
                </div>
              }
              bordered={false}
              className="glass-card"
              style={{ boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05)', borderRadius: '12px' }}
              styles={{ body: { padding: '16px 24px' } }}
            >
              {reports.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <Typography.Text type="secondary" italic>
                    {t('tasks.noReports', 'No reports submitted yet')}
                  </Typography.Text>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {reports.map((report) => (
                    <div 
                      key={report.id} 
                      style={{ 
                        display: 'flex', 
                        flexDirection: 'column', 
                        padding: '12px', 
                        background: '#f8f9fa', 
                        borderRadius: '8px', 
                        border: '1px solid #e9ecef' 
                      }}
                    >
                      <a 
                        href={`http://localhost:8080${report.fileUrl}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: '500', marginBottom: 4 }}
                      >
                        <FileOutlined /> {report.fileName}
                      </a>
                      <span style={{ fontSize: 11, color: '#868e96', alignSelf: 'flex-end' }}>
                        {new Date(report.uploadedAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

          </Space>
        </Col>

        {/* Right Column - Comments and Activities Tabs */}
        <Col xs={24} lg={8}>
          <Card 
            bordered={false}
            className="glass-card"
            style={{ boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05)', borderRadius: '12px', height: '100%', display: 'flex', flexDirection: 'column' }}
            styles={{ body: { flex: 1, padding: '16px 24px', overflowY: 'auto' } }}
          >
            <Tabs defaultActiveKey="comments" items={tabItems} />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default EditTaskPage;
