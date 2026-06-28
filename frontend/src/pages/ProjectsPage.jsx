import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Space, Popconfirm, Tag, Typography, Transfer, Progress, Tooltip, DatePicker } from 'antd';
import { ProjectOutlined, PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, TeamOutlined, EyeOutlined, PieChartOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import projectService from '../services/project.service';
import userService from '../services/user.service';
import authService from '../services/auth.service';

const { TextArea } = Input;
const { Option } = Select;
const { Title } = Typography;

const ProjectsPage = () => {
  const { t } = useTranslation();
  const [projects, setProjects] = useState([]);
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [loading, setLoading] = useState(false);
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
      
      // SẮP XẾP DỰ ÁN: ACTIVE > SUSPENDED > CANCELLED > COMPLETED
      const statusOrder = { 'ACTIVE': 0, 'SUSPENDED': 1, 'CANCELLED': 2, 'COMPLETED': 3 };
      const sorted = response.data.sort((a, b) => (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99));
      
      setProjects(sorted);
      setFilteredProjects(sorted);
    } catch (error) {
      message.error(t('projects.loadFailed', 'Could not load project list'));
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const response = await userService.getAllUsers();
      // CHẶN ADMIN: Không cho phép add Admin vào dự án
      const filtered = response.data.filter(u => u.role !== 'ROLE_ADMIN');

      const formattedUsers = filtered.map(u => ({
        key: u.id.toString(),
        title: u.username,
        description: `${u.fullName} (${u.role === 'ROLE_HEAD' ? t('role.head', 'Head') : (u.role === 'ROLE_MANAGER' ? t('role.manager', 'Manager') : t('role.employee', 'Employee'))})`,
        role: u.role,
      }));

      // SẮP XẾP: Trưởng phòng > Quản lý > Nhân viên
      const roleOrder = { 'ROLE_HEAD': 0, 'ROLE_MANAGER': 1, 'ROLE_EMPLOYEE': 2 };
      formattedUsers.sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);

      setAllUsers(formattedUsers);
    } catch (error) {
      console.error('Could not load user list');
    }
  };

  const fetchBusyUsers = async () => {
    try {
      const response = await projectService.getBusyUsers();
      setBusyUserIds(response.data);
    } catch (error) {
      console.error('Could not load busy users list');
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
    
    // Sắp xếp memberIds theo thứ tự role trong allUsers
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
    } catch (err) {
      message.error(t('projects.reportLoadFailed', 'Could not load project report'));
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

      // KIỂM TRA QUYỀN TẠI FRONTEND: Manager chỉ được động vào Employee
      if (isManager) {
        const tryingToTouchManager = editingProject.members.some(m => 
          m.role !== 'ROLE_EMPLOYEE' && toRemove.includes(m.id.toString())
        );
        if (tryingToTouchManager) {
          message.error(t('projects.managerOnlyEmployee', 'Error: Managers are only allowed to manage Employees!'));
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

      message.success(t('projects.memberUpdatedSuccess', 'Members updated successfully!'));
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
    }
  };

  const handleDelete = async (id) => {
    try {
      await projectService.deleteProject(id);
      message.success(t('projects.projectDeletedSuccess', 'Project deleted successfully!'));
      fetchProjects();
    } catch (error) {
      message.error(error.response?.data?.message || t('projects.deleteFailed', 'Could not delete project'));
    }
  };

  const columns = [
    {
      title: 'No.',
      key: 'index',
      render: (text, record, index) => index + 1,
      width: 60,
    },
    {
      title: t('projects.name'),
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: t('projects.createdBy'),
      dataIndex: ['createdBy', 'fullName'],
      key: 'creator',
      render: (text) => <Tag color="geekblue">{text || t('common.system', 'System')}</Tag>,
    },
    {
      title: t('projects.dueDate', 'Hạn chót'),
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (dueDate, record) => {
        if (!dueDate) return <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>;
        if (record.status === 'COMPLETED' || record.status === 'CANCELLED') {
          return <Tag style={{ fontSize: 11 }}>{dayjs(dueDate).format('DD/MM/YYYY')}</Tag>;
        }
        const daysLeft = dayjs(dueDate).diff(dayjs(), 'day');
        const isOverdue = daysLeft < 0;
        const isUrgent = daysLeft >= 0 && daysLeft <= 3;
        const color = isOverdue ? 'red' : isUrgent ? 'orange' : 'green';
        const label = isOverdue ? `Trễ ${Math.abs(daysLeft)}n` : daysLeft === 0 ? 'Hôm nay!' : `+${daysLeft}n`;
        return (
          <Tooltip title={`Hạn chót: ${dayjs(dueDate).format('DD/MM/YYYY')}`}>
            <Tag color={color} style={{ fontSize: 11, fontWeight: 600, cursor: 'default' }}>
              {dayjs(dueDate).format('DD/MM')} · {label}
            </Tag>
          </Tooltip>
        );
      }
    },
    {
      title: t('projects.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => {
        let color = 'blue';
        if (status === 'COMPLETED') color = 'green';
        if (status === 'CANCELLED') color = 'red';
        if (status === 'SUSPENDED') color = 'orange';
        return (
          <div>
            <Tag color={color}>{t(`status.${status}`)}</Tag>
            {record.reason && (
              <div style={{ fontSize: '12px', color: '#ff4d4f', marginTop: '4px', fontStyle: 'italic' }}>
                {t('projects.reason')}: {record.reason}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: t('projects.members'),
      key: 'members_count',
      render: (_, record) => {
        const isMember = record.members?.some(m => m.id === user?.id);
        const canViewMembers = isAdmin || isHead || isMember;
        const isManagerMember = record.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER');
        const canManageMembers = !isAdmin && (isHead || isManagerMember);

        if (canViewMembers) {
          const tooltipTitle = canManageMembers 
            ? t('projects.manageMembers', 'Manage Members') 
            : t('projects.viewMembers', 'View Members');
          return (
            <Tooltip title={tooltipTitle}>
              <Tag 
                icon={<TeamOutlined />} 
                color="blue" 
                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', transition: 'all 0.2s' }}
                onClick={() => showMemberModal(record)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.08)';
                  e.currentTarget.style.boxShadow = '0 2px 8px rgba(24, 144, 255, 0.35)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                {record.members?.length || 0}
              </Tag>
            </Tooltip>
          );
        }
        return <Tag icon={<TeamOutlined />} color="default">{record.members?.length || 0}</Tag>;
      },
    },
    {
      title: t('common.action'),
      key: 'action',
      render: (_, record) => {
        const isCreator = record.createdBy?.id === user?.id;
        
        const canEdit = !isAdmin && isHead;
        const canDelete = !isAdmin && isHead;
        const isManagerMember = record.members.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER');
        const canViewReport = !isAdmin && (isHead || isManagerMember);

        return (
          <Space size="middle">
            {canEdit ? (
              <Button type="link" icon={<EditOutlined />} onClick={() => showModal(record)}>{t('common.edit')}</Button>
            ) : (
              <Button type="link" icon={<EyeOutlined />} onClick={() => showModal(record)}>{t('common.view', 'View')}</Button>
            )}
            {canViewReport && (
              <Button 
                type="link" 
                icon={<PieChartOutlined />} 
                onClick={() => showReportModal(record.id)}
              >
                {t('projects.report', 'Report')}
              </Button>
            )}
            {canDelete && (
              <Popconfirm
                title={t('projects.deleteTitle', 'Delete Project')}
                description={t('projects.deleteConfirm', 'Are you sure you want to delete this project?')}
                onConfirm={() => handleDelete(record.id)}
                okText={t('common.delete')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
              >
                <Button type="link" danger icon={<DeleteOutlined />}>{t('common.delete')}</Button>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={2}>{t('projects.title')}</Title>
        <Space>
          <Input
            placeholder={t('projects.searchPlaceholder', 'Search projects...')}
            prefix={<SearchOutlined />}
            onChange={(e) => onSearch(e.target.value)}
            style={{ width: 300 }}
            allowClear
          />
          {isHead && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => showModal()}>
              {t('projects.addNew')}
            </Button>
          )}
        </Space>
      </div>

      <Table columns={columns} dataSource={filteredProjects} rowKey="id" loading={loading} />

      <Modal 
        title={editingProject ? (isHead ? t('projects.editProject') : t('projects.projectDetails', 'Project Details')) : t('projects.addNew')} 
        open={isModalVisible} 
        onCancel={handleCancel} 
        footer={(!isHead && editingProject) ? [
          <Button key="close" onClick={handleCancel}>{t('common.close')}</Button>
        ] : null}
      >
        <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ status: 'ACTIVE' }} disabled={!isHead && !!editingProject}>
          <Form.Item name="name" label={t('projects.name')} rules={[{ required: true, message: t('projects.requiredName', 'Please input project name!') }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label={t('projects.desc')}>
            <TextArea rows={4} />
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
              rules={[{ required: true, message: t('projects.requiredReason', 'Please input reason!') }]}
            >
              <TextArea rows={3} placeholder={t('projects.reasonPlaceholder', 'Enter reason for status change...')} />
            </Form.Item>
          )}
          {isHead && (
            <Form.Item>
              <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                <Button onClick={handleCancel}>{t('common.cancel')}</Button>
                <Button type="primary" htmlType="submit">{t('common.confirm')}</Button>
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
        width={700}
        okText={t('common.save')}
        cancelText={t('common.close')}
        footer={(isAdmin || editingProject?.status === 'COMPLETED' || (!isHead && !editingProject?.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER'))) ? [
          <Button key="close" onClick={handleCancel}>{t('common.close')}</Button>
        ] : undefined}
      >
        <div style={{ marginBottom: 20 }}>
          <Typography.Text type="secondary">
            {editingProject?.status === 'COMPLETED' 
              ? t('projects.completedNoEdit', 'Project is COMPLETED, member list cannot be modified.') 
              : (isHead ? t('projects.headAssignHelp', 'Your Majesty can appoint Managers or Employees for this project.') : t('projects.managerAssignHelp', 'Managers can add Employees to perform tasks.'))}
          </Typography.Text>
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
            width: 300,
            height: 400,
          }}
          targetKeys={targetKeys}
          onChange={handleMemberChange}
          render={(item) => item.description}
          titles={[t('projects.systemUsers', 'System Users'), t('projects.projectMembers', 'Project Members')]}
          disabled={isAdmin || editingProject?.status === 'COMPLETED' || (!isHead && !editingProject?.members?.some(m => m.id === user?.id && m.role === 'ROLE_MANAGER'))}
        />
      </Modal>

      <Modal
        title={t('projects.projectReportTitle', 'Project Performance Report')}
        open={isReportModalVisible}
        onCancel={() => setIsReportModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsReportModalVisible(false)}>{t('common.close')}</Button>
        ]}
        width={750}
      >
        {projectReport && (
          <div>
            <Title level={4} style={{ borderBottom: '1px solid #f0f0f0', paddingBottom: '8px' }}>
              {projectReport.projectName}
            </Title>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <div>
                <p><strong>{t('projects.desc')}:</strong> {projectReport.description || '-'}</p>
                <p>
                  <strong>{t('projects.status')}:</strong>{' '}
                  <Tag color={projectReport.status === 'ACTIVE' ? 'green' : 'orange'}>
                    {t(`status.${projectReport.status}`)}
                  </Tag>
                </p>
                {projectReport.reason && <p><strong>{t('projects.reason')}:</strong> {projectReport.reason}</p>}
              </div>
              <div style={{ background: '#f9f9f9', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                <Title level={5} style={{ margin: 0, color: '#666' }}>{t('projects.averageProgress', 'Average Progress')}</Title>
                <div style={{ fontSize: '36px', fontWeight: 'bold', color: '#1890ff', margin: '10px 0' }}>
                  {Math.round(projectReport.averageProgress)}%
                </div>
                <Progress percent={Math.round(projectReport.averageProgress)} showInfo={false} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '24px', textAlign: 'center' }}>
              <div style={{ border: '1px solid #e8e8e8', borderRadius: '4px', padding: '8px' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{projectReport.totalTasks}</div>
                <div style={{ fontSize: '12px', color: '#888' }}>{t('dashboard.totalTasks', 'Total Tasks')}</div>
              </div>
              <div style={{ border: '1px solid #e8e8e8', borderRadius: '4px', padding: '8px' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#1890ff' }}>{projectReport.newTasks}</div>
                <div style={{ fontSize: '12px', color: '#888' }}>{t('status.NEW')}</div>
              </div>
              <div style={{ border: '1px solid #e8e8e8', borderRadius: '4px', padding: '8px' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#fa8c16' }}>{projectReport.inProgressTasks}</div>
                <div style={{ fontSize: '12px', color: '#888' }}>{t('status.IN_PROGRESS')}</div>
              </div>
              <div style={{ border: '1px solid #e8e8e8', borderRadius: '4px', padding: '8px' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#52c41a' }}>{projectReport.closedTasks}</div>
                <div style={{ fontSize: '12px', color: '#888' }}>{t('status.CLOSED')}</div>
              </div>
            </div>

            <Title level={5} style={{ marginBottom: '12px' }}>{t('projects.memberContribution', 'Member Progress & Contribution')}</Title>
            <Table
              dataSource={projectReport.memberStats}
              rowKey="memberId"
              pagination={false}
              size="small"
              columns={[
                { title: t('users.fullName'), dataIndex: 'fullName', key: 'fullName' },
                { title: t('dashboard.totalTasks'), dataIndex: 'totalTasks', key: 'totalTasks', align: 'center' },
                { title: t('status.CLOSED'), dataIndex: 'closedTasks', key: 'closedTasks', align: 'center' },
                {
                  title: t('projects.averageProgress', 'Average Progress'),
                  dataIndex: 'averageProgress',
                  key: 'averageProgress',
                  render: (val) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Progress percent={Math.round(val)} size="small" showInfo={false} style={{ width: '80px', margin: 0 }} />
                      <span style={{ fontSize: '13px', fontWeight: 'bold', minWidth: '35px' }}>{Math.round(val)}%</span>
                    </div>
                  )
                }
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ProjectsPage;
