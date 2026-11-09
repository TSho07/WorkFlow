import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Space, Popconfirm, Avatar } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import userService from '../services/user.service';
import authService from '../services/auth.service';
import PageHeader from '../components/ui/PageHeader';
import { RoleBadge } from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';

const { Option } = Select;

const UsersPage = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();
  const isAdmin = currentUser?.role === 'ROLE_ADMIN';

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await userService.getAllUsers();
      setUsers(response.data);
      setFilteredUsers(response.data);
    } catch {
      message.error(t('users.loadFailed', 'Không thể tải danh sách người dùng.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const onSearch = (value) => {
    const lowerCaseValue = value.toLowerCase();
    const filtered = users.filter(user =>
      user.username.toLowerCase().includes(lowerCaseValue) ||
      user.fullName.toLowerCase().includes(lowerCaseValue) ||
      user.email?.toLowerCase().includes(lowerCaseValue)
    );
    setFilteredUsers(filtered);
  };

  const showModal = (user = null) => {
    setEditingUser(user);
    if (user) {
      form.setFieldsValue({
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      });
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  const handleCancel = () => {
    setIsModalVisible(false);
    setEditingUser(null);
    form.resetFields();
  };

  const onFinish = async (values) => {
    setSubmitting(true);
    try {
      if (editingUser) {
        const { password, ...updateData } = values;
        await userService.updateUser(editingUser.id, updateData);
        message.success(t('users.userUpdatedSuccess'));
      } else {
        await userService.register(
          values.username,
          values.email,
          values.password,
          values.fullName,
          values.role
        );
        message.success(t('users.userCreatedSuccess'));
      }
      setIsModalVisible(false);
      setEditingUser(null);
      form.resetFields();
      fetchUsers();
    } catch (error) {
      const resMessage = error.response?.data?.message || t('common.error');
      message.error(resMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await userService.deleteUser(id);
      message.success(t('users.userDeletedSuccess'));
      fetchUsers();
    } catch (error) {
      const resMessage = error.response?.data?.message || t('common.error');
      message.error(resMessage);
    }
  };

  const columns = [
    {
      title: '#',
      key: 'index',
      render: (_, __, index) => <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{index + 1}</span>,
      width: 56,
    },
    {
      title: t('users.fullName'),
      dataIndex: 'fullName',
      key: 'fullName',
      render: (fullName, record) => (
        <Space size={10}>
          <Avatar size={26} style={{ backgroundColor: 'var(--zinc-800)', color: '#fff', fontWeight: 600, fontSize: 12, borderRadius: 4 }}>
            {fullName ? fullName.charAt(0).toUpperCase() : 'U'}
          </Avatar>
          <div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: 13, lineHeight: 1.3 }}>{fullName}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>@{record.username}</div>
          </div>
        </Space>
      ),
    },
    {
      title: t('users.email'),
      dataIndex: 'email',
      key: 'email',
      render: (email) => <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{email}</span>,
    },
    {
      title: t('users.role'),
      dataIndex: 'role',
      key: 'role',
      width: 160,
      filters: [
        { text: t('role.admin', 'Administrator'), value: 'ROLE_ADMIN' },
        { text: t('role.head', 'Head'), value: 'ROLE_HEAD' },
        { text: t('role.manager', 'Manager'), value: 'ROLE_MANAGER' },
        { text: t('role.employee', 'Employee'), value: 'ROLE_EMPLOYEE' },
      ],
      onFilter: (value, record) => record.role === value,
      render: (role) => <RoleBadge role={role} />,
    },
  ];

  if (isAdmin) {
    columns.push({
      title: '',
      key: 'action',
      width: 150,
      align: 'right',
      render: (_, record) => {
        const isSelf = record.id === currentUser?.id;
        const isRecordAdmin = record.role === 'ROLE_ADMIN';

        const canEdit = isSelf || !isRecordAdmin;
        const canDelete = !isRecordAdmin && !isSelf;

        return (
          <Space size={6}>
            {canEdit && (
              <Button
                size="small"
                className="row-action-btn"
                onClick={() => showModal(record)}
              >
                {t('common.edit')}
              </Button>
            )}
            {canDelete && (
              <Popconfirm
                title={t('users.deleteTitle', 'Xác nhận xóa tài khoản')}
                description={t('users.deleteConfirm', 'Hành động này không thể hoàn tác. Bạn chắc chắn muốn xóa?')}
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
    });
  }

  return (
    <section aria-label={t('users.title')}>
      <PageHeader
        title={t('users.title')}
        subtitle="Danh sách tài khoản nhân sự và phân quyền truy cập"
        badge={
          <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '1px 7px', borderRadius: 4, border: '1px solid var(--border-default)' }}>
            {filteredUsers.length}
          </span>
        }
        extra={
          <>
            <Input
              placeholder={t('users.searchPlaceholder', 'Tìm theo tên đăng nhập, họ tên, email...')}
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              onChange={(e) => onSearch(e.target.value)}
              style={{ width: 260 }}
              allowClear
              aria-label={t('users.searchPlaceholder')}
            />
            {isAdmin && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => showModal()}>
                {t('users.addNew')}
              </Button>
            )}
          </>
        }
      />

      <Table
        columns={columns}
        dataSource={filteredUsers}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
        locale={{
          emptyText: (
            <EmptyState
              title="Không tìm thấy người dùng"
              description="Thử tìm kiếm với từ khóa khác hoặc tạo tài khoản mới."
              actionLabel={isAdmin ? t('users.addNew') : undefined}
              onAction={isAdmin ? () => showModal() : undefined}
            />
          ),
        }}
      />

      <Modal
        title={editingUser ? t('users.editUser') : t('users.addNew')}
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={onFinish} style={{ marginTop: 16 }}>
          <Form.Item
            name="username"
            label={t('users.username')}
            rules={[{ required: true, message: t('users.requiredUsername') }]}
          >
            <Input disabled={!!editingUser} placeholder="vd: nguyenvana" />
          </Form.Item>
          <Form.Item
            name="fullName"
            label={t('users.fullName')}
            rules={[{ required: true, message: t('users.requiredFullName', 'Vui lòng nhập họ và tên!') }]}
          >
            <Input placeholder="vd: Nguyễn Văn A" />
          </Form.Item>
          <Form.Item
            name="email"
            label={t('users.email')}
            rules={[{ required: true, type: 'email', message: t('users.requiredEmail', 'Vui lòng nhập địa chỉ email hợp lệ!') }]}
          >
            <Input placeholder="vd: nguyenvana@workflow.com" />
          </Form.Item>
          {!editingUser && (
            <Form.Item
              name="password"
              label={t('users.password')}
              rules={[{ required: true, message: t('users.requiredPassword') }]}
            >
              <Input.Password placeholder="Nhập mật khẩu khởi tạo..." />
            </Form.Item>
          )}
          <Form.Item
            name="role"
            label={t('users.role')}
            rules={[{ required: true, message: t('users.requiredRole', 'Vui lòng chọn vai trò!') }]}
          >
            <Select placeholder={t('users.chooseRole', 'Chọn vai trò phân quyền')}>
              <Option value="ROLE_HEAD">{t('role.head', 'Trưởng phòng')}</Option>
              <Option value="ROLE_MANAGER">{t('role.manager', 'Quản lý dự án')}</Option>
              <Option value="ROLE_EMPLOYEE">{t('role.employee', 'Nhân viên')}</Option>
            </Select>
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, marginTop: 20 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={handleCancel}>{t('common.cancel')}</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingUser ? t('common.save', 'Lưu thay đổi') : t('users.addNew')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </section>
  );
};

export default UsersPage;
