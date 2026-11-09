import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Space, Popconfirm, Tag, Typography, Transfer, Progress, Tooltip, DatePicker } from 'antd';
import { PlusOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import projectService from '../services/project.service';
import userService from '../services/user.service';
import authService from '../services/auth.service';
import PageHeader from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';

const { TextArea } = Input;
const { Option } = Select;
const { Title, Text } = Typography;

const ProjectsPage = () => {
  const { t } = useTranslation();
  const [projects, setProjects] = useState([]);
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isMemberModalVisible, setIsMemberModalVisible] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [busyUserIds, setBusyUserIds] = useState([]);
  const [targetKeys, setTargetKeys] = useState([]);
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [projectReport, setProjectReport] = useState(null);
  const [form] = Form.useForm();
  const statusValue = Form.useWatch('status', form);
  
  const user = authService.getCurrentUser();
  const isAdmin = user?.role === 'ROLE_ADMIN';
  const isHead = user?.role === 'ROLE_HEAD';
  const isManager = user?.role === 'ROLE_MANAGER';
  const isEmployee = user?.role === 'ROLE_EMPLOYEE';

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const response = await projectService.getAllProjects();
      const statusOrder = { 'ACTIVE': 0, 'SUSPENDED': 1, 'CANCELLED': 2, 'COMPLETED': 3 };
      const sorted = response.data.sort((a, b) => (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99));
      
      setProjects(sorted);
      setFilteredProjects(sorted);
    } catch {
      message.error(t('projects.loadFailed', 'Không thể tải danh sách dự án'));
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const response = await userService.getAllUsers();
      const filtered = response.data.filter(u => u.role !== 'ROLE_ADMIN');

      const formattedUsers = filtered.map(u => ({
        key: u.id.toString(),
        title: u.username,
        description: `${u.fullName} (${u.role === 'ROLE_HEAD' ? t('role.head', 'Head') : (u.role === 'ROLE_MANAGER' ? t('role.manager', 'Manager') : t('role.employee', 'Employee'))})`,
        role: u.role,
      }));

      const roleOrder = { 'ROLE_HEAD': 0, 'ROLE_MANAGER': 1, 'ROLE_EMPLOYEE': 2 };
      formattedUsers.sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);

      setAllUsers(formattedUsers);
    } catch {
      // Silently ignore
    }
  };

  const fetchBusyUsers = async () => {
    try {
      const response = await projectService.getBusyUsers();
      setBusyUserIds(response.data);
    } catch {
      // Silently ignore
    }
  };

  useEffect(() => {
    fetchProjects();
    if (isAdmin || isHead || isManager || isEmployee) {
      fetchAllUsers();
    }
  }, []);

  const onSearch = (value) => {
    const lowerCaseValue = value.toLowerCase();
    const filtered = projects.filter(project => 
      project.name.toLowerCase().includes(lowerCaseValue) || 
      project.description?.toLowerCase().includes(lowerCaseValue)
    );
    setFilteredProjects(filtered);
  };

  const showModal = (project = null) => {
    setEditingProject(project);
    if (project) {
      form.setFieldsValue({
        ...project,
        dueDate: project.dueDate ? dayjs(project.dueDate) : null
      });
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  const showMemberModal = (project) => {
    setEditingProject(project);
    const memberIds = project.members.map(m => m.id.toString());
    
    const sortedMemberIds = [...memberIds].sort((a, b) => {
      const indexA = allUsers.findIndex(u => u.key === a);
      const indexB = allUsers.findIndex(u => u.key === b);
      return indexA - indexB;
    });
    
    setTargetKeys(sortedMemberIds);
    fetchBusyUsers();
    setIsMemberModalVisible(true);
  };

  const showReportModal = async (projectId) => {
    setLoading(true);
    try {
      const res = await projectService.getProjectReport(projectId);
      setProjectReport(res.data);
      setIsReportModalVisible(true);
    } catch {
      message.error(t('projects.reportLoadFailed', 'Không thể tải báo cáo dự án'));
    } finally {
      setLoading(false);
    }
  };

  const handleMemberChange = (nextTargetKeys) => {
    const sorted = [...nextTargetKeys].sort((a, b) => {
      const indexA = allUsers.findIndex(u => u.key === a);
      const indexB = allUsers.findIndex(u => u.key === b);
      return indexA - indexB;
    });
    setTargetKeys(sorted);
  };

  const saveMembers = async () => {
    setLoading(true);
    try {
      const currentMemberIds = editingProject.members.map(m => m.id.toString());
      const toAdd = targetKeys.filter(id => !currentMemberIds.includes(id));
      const toRemove = currentMemberIds.filter(id => !targetKeys.includes(id));

      if (isManager) {
        const tryingToTouchManager = editingProject.members.some(m => 
          m.role !== 'ROLE_EMPLOYEE' && toRemove.includes(m.id.toString())
        );
        if (tryingToTouchManager) {
          message.error(t('projects.managerOnlyEmployee', 'Lỗi: Quản lý chỉ được phép quản lý Nhân viên!'));
          setLoading(false);
          return;
        }
      }

      for (const userId of toAdd) {
        await projectService.addMember(editingProject.id, userId);
      }
      for (const userId of toRemove) {
        await projectService.removeMember(editingProject.id, userId);
      }

      message.success(t('projects.memberUpdatedSuccess', 'Cập nhật thành viên thành công!'));
      setIsMemberModalVisible(false);
      fetchProjects();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setIsModalVisible(false);
    setIsMemberModalVisible(false);
    setEditingProject(null);
    form.resetFields();
  };

  const onFinish = async (values) => {
    setSubmitting(true);
    try {
      const payload = { ...values };
      if (payload.dueDate) {
        payload.dueDate = payload.dueDate.format('YYYY-MM-DD');
      }

      if (editingProject) {
        await projectService.updateProject(editingProject.id, payload);
        message.success(t('projects.projectUpdatedSuccess'));
      } else {
        await projectService.createProject(payload);
        message.success(t('projects.projectCreatedSuccess'));
      }
      setIsModalVisible(false);
      setEditingProject(null);
      form.resetFields();
      fetchProjects();
    } catch (error) {
      message.error(error.response?.data?.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await projectService.deleteProject(id);
      message.success(t('projects.projectDeletedSuccess', 'Xóa dự án thành công!'));
      fetchProjects();
    } catch (error) {
      message.error(error.response?.data?.message || t('projects.deleteFailed', 'Không thể xóa dự án'));
    }
  };

  const columns = [
    {
      title: '#',
      key: 'index',
      render: (_, __, index) => <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{index + 1}</span>,
      width: 52,
    },
    {
      title: t('projects.name'),
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <div>
          <span style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: 13 }}>{text}</span>
          {record.description && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, maxWidth: 340, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {record.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('projects.createdBy'),
      dataIndex: ['createdBy', 'fullName'],
      key: 'creator',
      width: 160,
      render: (text) => <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{text || t('common.system', 'System')}</span>,
    },
    {
      title: t('projects.dueDate', 'Hạn chót'),
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 145,
      render: (dueDate, record) => {
        if (!dueDate) return <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>;
        if (record.status === 'COMPLETED' || record.status === 'CANCELLED') {
          return <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{dayjs(dueDate).format('DD/MM/YYYY')}</span>;
        }
        const daysLeft = dayjs(dueDate).diff(dayjs(), 'day');
        const isOverdue = daysLeft < 0;
        const isUrgent = daysLeft >= 0 && daysLeft <= 3;
        const textColor = isOverdue ? 'var(--status-danger)' : isUrgent ? 'var(--status-warning)' : 'var(--text-secondary)';
        const label = isOverdue ? `Trễ ${Math.abs(daysLeft)}n` : daysLeft === 0 ? 'Hôm nay' : `+${daysLeft}n`;
        return (
          <Tooltip title={`Hạn chót: ${dayjs(dueDate).format('DD/MM/YYYY')}`}>
            <span style={{ fontSize: 12, fontWeight: 500, fontFamily: 'var(--font-mono)', color: textColor }}>
              {dayjs(dueDate).format('DD/MM')} ({label})
            </span>
          </Tooltip>
        );
      }
    },
    {
      title: t('projects.status'),
      dataIndex: 'status',
      key: 'status',
      width: 155,
      filters: [
        { text: t('status.ACTIVE'), value: 'ACTIVE' },
        { text: t('status.COMPLETED'), value: 'COMPLETED' },
        { text: t('status.SUSPENDED'), value: 'SUSPENDED' },
        { text: t('status.CANCELLED'), value: 'CANCELLED' },
      ],
      onFilter: (value, record) => record.status === value,
      render: (status, record) => (
        <div>
          <StatusBadge status={status} />
          {record.reason && (
            <div style={{ fontSize: 11, color: 'var(--status-danger)', marginTop: 3 }}>
              {record.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('projects.members'),
      key: 'members_count',
      width: 110,
      align: 'center',
      render: (_, record) => {
        const isMember = record.members?.some(m => m.id === user?.id);
        const canViewMembers = isAdmin || isHead || isMember;
        const isManagerMember = record.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER');
        const canManageMembers = !isAdmin && (isHead || isManagerMember);

        if (canViewMembers) {
          const tooltipTitle = canManageMembers 
            ? t('projects.manageMembers', 'Quản lý thành viên') 
            : t('projects.viewMembers', 'Xem thành viên');
          return (
            <Tooltip title={tooltipTitle}>
              <Button
                size="small"
                className="row-action-btn"
                icon={<TeamOutlined style={{ fontSize: 12 }} />}
                onClick={() => showMemberModal(record)}
              >
                {record.members?.length || 0}
              </Button>
            </Tooltip>
          );
        }
        return <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{record.members?.length || 0}</span>;
      },
    },
    {
      title: '',
      key: 'action',
      width: 210,
      align: 'right',
      render: (_, record) => {
        const canEdit = !isAdmin && isHead;
        const canDelete = !isAdmin && isHead;
        const isManagerMember = record.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER');
        const canViewReport = !isAdmin && (isHead || isManagerMember);

        return (
          <Space size={6}>
            {canEdit ? (
              <Button size="small" className="row-action-btn" onClick={() => showModal(record)}>
                {t('common.edit')}
              </Button>
            ) : (
              <Button size="small" className="row-action-btn" onClick={() => showModal(record)}>
                {t('common.view', 'Xem')}
              </Button>
            )}
            {canViewReport && (
              <Button size="small" className="row-action-btn" onClick={() => showReportModal(record.id)}>
                {t('projects.report', 'Báo cáo')}
              </Button>
            )}
            {canDelete && (
              <Popconfirm
                title={t('projects.deleteTitle', 'Xóa dự án')}
                description={t('projects.deleteConfirm', 'Bạn có chắc chắn muốn xóa dự án này không?')}
                onConfirm={() => handleDelete(record.id)}
                okText={t('common.delete')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
              >
                <Button size="small" className="row-action-btn row-action-btn-danger">
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <section aria-label={t('projects.title')}>
      <PageHeader
        title={t('projects.title')}
        subtitle="Quản lý danh sách dự án, thành viên và báo cáo tiến độ"
        badge={
          <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '1px 7px', borderRadius: 4, border: '1px solid var(--border-default)' }}>
            {filteredProjects.length}
          </span>
        }
        extra={
          <>
            <Input
              placeholder={t('projects.searchPlaceholder', 'Tìm kiếm dự án...')}
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              onChange={(e) => onSearch(e.target.value)}
              style={{ width: 240 }}
              allowClear
              aria-label={t('projects.searchPlaceholder')}
            />
            {isHead && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => showModal()}>
                {t('projects.addNew')}
              </Button>
            )}
          </>
        }
      />

      <Table
        columns={columns}
        dataSource={filteredProjects}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
        locale={{
          emptyText: (
            <EmptyState
              title="Chưa có dự án nào"
              description="Thử thay đổi từ khóa tìm kiếm hoặc tạo dự án mới."
              actionLabel={isHead ? t('projects.addNew') : undefined}
              onAction={isHead ? () => showModal() : undefined}
            />
          ),
        }}
      />

      <Modal 
        title={editingProject ? (isHead ? t('projects.editProject') : t('projects.projectDetails', 'Chi tiết dự án')) : t('projects.addNew')} 
        open={isModalVisible} 
        onCancel={handleCancel} 
        footer={(!isHead && editingProject) ? [
          <Button key="close" onClick={handleCancel}>{t('common.close')}</Button>
        ] : null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ status: 'ACTIVE' }} disabled={!isHead && !!editingProject} style={{ marginTop: 16 }}>
          <Form.Item name="name" label={t('projects.name')} rules={[{ required: true, message: t('projects.requiredName', 'Vui lòng nhập tên dự án!') }]}>
            <Input placeholder="Nhập tên dự án..." />
          </Form.Item>
          <Form.Item name="description" label={t('projects.desc')}>
            <TextArea rows={3} placeholder="Mô tả mục tiêu và phạm vi dự án..." />
          </Form.Item>
          <Form.Item name="dueDate" label={t('projects.dueDate', 'Hạn chót')}>
            <DatePicker 
              style={{ width: '100%' }} 
              format="DD/MM/YYYY" 
              placeholder={t('projects.selectDueDate', 'Chọn hạn chót...')} 
            />
          </Form.Item>
          <Form.Item name="status" label={t('projects.status')} rules={[{ required: true }]}>
            <Select>
              <Option value="ACTIVE">{t('status.ACTIVE')}</Option>
              <Option value="COMPLETED">{t('status.COMPLETED')}</Option>
              <Option value="SUSPENDED">{t('status.SUSPENDED')}</Option>
              <Option value="CANCELLED">{t('status.CANCELLED')}</Option>
            </Select>
          </Form.Item>

          {(statusValue === 'SUSPENDED' || statusValue === 'CANCELLED') && (
            <Form.Item 
              name="reason" 
              label={t('projects.reason')} 
              rules={[{ required: true, message: t('projects.requiredReason', 'Vui lòng nhập lý do!') }]}
            >
              <TextArea rows={2} placeholder={t('projects.reasonPlaceholder', 'Nhập lý do tạm dừng hoặc hủy dự án...')} />
            </Form.Item>
          )}
          {isHead && (
            <Form.Item style={{ marginBottom: 0, marginTop: 20 }}>
              <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                <Button onClick={handleCancel}>{t('common.cancel')}</Button>
                <Button type="primary" htmlType="submit" loading={submitting}>
                  {editingProject ? t('common.save', 'Lưu thay đổi') : t('projects.addNew')}
                </Button>
              </Space>
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal
        title={`${t('projects.members')}: ${editingProject?.name}`}
        open={isMemberModalVisible}
        onCancel={handleCancel}
        onOk={saveMembers}
        confirmLoading={loading}
        width={680}
        okText={t('common.save', 'Lưu thành viên')}
        cancelText={t('common.close')}
        footer={(isAdmin || editingProject?.status === 'COMPLETED' || (!isHead && !editingProject?.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER'))) ? [
          <Button key="close" onClick={handleCancel}>{t('common.close')}</Button>
        ] : undefined}
      >
        <div style={{ marginBottom: 14 }}>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {editingProject?.status === 'COMPLETED' 
              ? t('projects.completedNoEdit', 'Dự án đã HOÀN THÀNH, không thể thay đổi danh sách thành viên.') 
              : (isHead ? t('projects.headAssignHelp', 'Trưởng phòng có thể bổ nhiệm Quản lý hoặc Nhân viên vào dự án này.') : t('projects.managerAssignHelp', 'Quản lý có thể thêm hoặc bớt Nhân viên thực hiện công việc.'))}
          </Text>
        </div>
        <Transfer
          dataSource={allUsers.map(u => {
            const isCreator = u.key === editingProject?.createdBy?.id?.toString();
            const isBusyElsewhere = busyUserIds.includes(parseInt(u.key)) && !editingProject?.members?.some(m => m.id.toString() === u.key);
            const isHeadOrManager = u.role === 'ROLE_HEAD' || u.role === 'ROLE_MANAGER';
            const isProtected = !isHead && isHeadOrManager;

            return {
              ...u,
              disabled: isCreator || isBusyElsewhere || isProtected
            };
          })}
          showSearch
          listStyle={{
            width: 290,
            height: 360,
          }}
          targetKeys={targetKeys}
          onChange={handleMemberChange}
          render={(item) => item.description}
          titles={[t('projects.systemUsers', 'Nhân sự hệ thống'), t('projects.projectMembers', 'Thành viên dự án')]}
          disabled={isAdmin || editingProject?.status === 'COMPLETED' || (!isHead && !editingProject?.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER'))}
        />
      </Modal>

      <Modal
        title={t('projects.projectReportTitle', 'Báo cáo hiệu suất dự án')}
        open={isReportModalVisible}
        onCancel={() => setIsReportModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsReportModalVisible(false)}>{t('common.close')}</Button>
        ]}
        width={720}
      >
        {projectReport && (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-default)', paddingBottom: 12, marginBottom: 16 }}>
              <Title level={5} style={{ margin: 0 }}>
                {projectReport.projectName}
              </Title>
              <StatusBadge status={projectReport.status} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 16, marginBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <p><strong>{t('projects.desc')}:</strong> {projectReport.description || '—'}</p>
                {projectReport.reason && <p><strong>{t('projects.reason')}:</strong> {projectReport.reason}</p>}
              </div>
              <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 'var(--radius-md)', textAlign: 'center', border: '1px solid var(--border-default)' }}>
                <Text type="secondary" style={{ fontSize: 12 }}>{t('projects.averageProgress', 'Tiến độ trung bình')}</Text>
                <div style={{ fontSize: 24, fontWeight: 600, color: 'var(--text-primary)', margin: '4px 0', fontFamily: 'var(--font-mono)' }}>
                  {Math.round(projectReport.averageProgress)}%
                </div>
                <Progress percent={Math.round(projectReport.averageProgress)} size="small" showInfo={false} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
              <div className="kpi-card" style={{ padding: 12 }}>
                <span className="kpi-label">{t('dashboard.totalTasks', 'Tổng công việc')}</span>
                <span className="kpi-value" style={{ fontSize: 18 }}>{projectReport.totalTasks}</span>
              </div>
              <div className="kpi-card" style={{ padding: 12 }}>
                <span className="kpi-label">{t('status.NEW')}</span>
                <span className="kpi-value" style={{ fontSize: 18 }}>{projectReport.newTasks}</span>
              </div>
              <div className="kpi-card" style={{ padding: 12 }}>
                <span className="kpi-label">{t('status.IN_PROGRESS')}</span>
                <span className="kpi-value" style={{ fontSize: 18, color: 'var(--status-warning)' }}>{projectReport.inProgressTasks}</span>
              </div>
              <div className="kpi-card" style={{ padding: 12 }}>
                <span className="kpi-label">{t('status.CLOSED')}</span>
                <span className="kpi-value" style={{ fontSize: 18, color: 'var(--status-success)' }}>{projectReport.closedTasks}</span>
              </div>
            </div>

            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10 }}>{t('projects.memberContribution', 'Tiến độ & Đóng góp của thành viên')}</div>
            <Table
              dataSource={projectReport.memberStats}
              rowKey="memberId"
              pagination={false}
              size="small"
              columns={[
                { title: t('users.fullName'), dataIndex: 'fullName', key: 'fullName', render: (val) => <span style={{ fontWeight: 500 }}>{val}</span> },
                { title: t('dashboard.totalTasks'), dataIndex: 'totalTasks', key: 'totalTasks', align: 'center' },
                { title: t('status.CLOSED'), dataIndex: 'closedTasks', key: 'closedTasks', align: 'center' },
                {
                  title: t('projects.averageProgress', 'Tiến độ trung bình'),
                  dataIndex: 'averageProgress',
                  key: 'averageProgress',
                  render: (val) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Progress percent={Math.round(val)} size="small" showInfo={false} style={{ width: 80, margin: 0 }} />
                      <span style={{ fontSize: 12, fontWeight: 500, fontFamily: 'var(--font-mono)', minWidth: 36 }}>{Math.round(val)}%</span>
                    </div>
                  )
                }
              ]}
            />
          </div>
        )}
      </Modal>
    </section>
  );
};

export default ProjectsPage;
