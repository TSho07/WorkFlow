import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Tag, Space, Popconfirm } from 'antd';
import { UserAddOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import userService from '../services/user.service';
import authService from '../services/auth.service';

const { Option } = Select;

const UsersPage = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await userService.getAllUsers();
      setUsers(response.data);
      setFilteredUsers(response.data);
    } catch (error) {
      message.error(t('users.loadFailed', 'Could not load user list'));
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
      user.fullName.toLowerCase().includes(lowerCaseValue)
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
      title: 'No.',
      key: 'index',
      render: (text, record, index) => index + 1,
      width: 70,
    },
    {
      title: t('users.username'),
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: t('users.fullName'),
      dataIndex: 'fullName',
      key: 'fullName',
    },
    {
      title: t('users.email'),
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: t('users.role'),
      dataIndex: 'role',
      key: 'role',
      render: (role) => {
        let color = 'blue';
        let text = role;
        if (role === 'ROLE_ADMIN') { color = 'volcano'; text = t('role.admin', 'Administrator'); }
        if (role === 'ROLE_HEAD') { color = 'purple'; text = t('role.head', 'Head'); }
        if (role === 'ROLE_MANAGER') { color = 'blue'; text = t('role.manager', 'Manager'); }
        if (role === 'ROLE_EMPLOYEE') { color = 'green'; text = t('role.employee', 'Employee'); }
        return <Tag color={color}>{text}</Tag>;
      },
    },
  ];

  if (currentUser?.role === 'ROLE_ADMIN') {
    columns.push({
      title: t('common.action'),
      key: 'action',
      render: (_, record) => {
        const isSelf = record.id === currentUser?.id;
        const isAdmin = record.role === 'ROLE_ADMIN';
        
        const canEdit = isSelf || !isAdmin;
        const canDelete = !isAdmin && !isSelf;

        return (
          <Space size="middle">
            {canEdit && (
              <Button type="link" icon={<EditOutlined />} onClick={() => showModal(record)}>{t('common.edit')}</Button>
            )}
            {canDelete && (
              <Popconfirm
                title={t('users.deleteTitle', 'Delete User')}
                description={t('users.deleteConfirm', 'Are you sure you want to delete this user?')}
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
    });
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2>{t('users.title')}</h2>
        <Space>
          <Input
            placeholder={t('users.searchPlaceholder', 'Search by username or full name...')}
            prefix={<SearchOutlined />}
            onChange={(e) => onSearch(e.target.value)}
            style={{ width: 350 }}
            allowClear
          />
          {currentUser?.role === 'ROLE_ADMIN' && (
            <Button type="primary" icon={<UserAddOutlined />} onClick={() => showModal()}>
              {t('users.addNew')}
            </Button>
          )}
        </Space>
      </div>

      <Table columns={columns} dataSource={filteredUsers} rowKey="id" loading={loading} />

      <Modal 
        title={editingUser ? t('users.editUser') : t('users.addNew')} 
        open={isModalVisible} 
        onCancel={handleCancel} 
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Form.Item 
            name="username" 
            label={t('users.username')} 
            rules={[{ required: true, message: t('users.requiredUsername') }]}
          >
            <Input disabled={!!editingUser} />
          </Form.Item>
          <Form.Item name="fullName" label={t('users.fullName')} rules={[{ required: true, message: t('users.requiredFullName', 'Please input full name!') }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label={t('users.email')} rules={[{ required: true, type: 'email', message: t('users.requiredEmail', 'Please input a valid email!') }]}>
            <Input />
          </Form.Item>
          {!editingUser && (
            <Form.Item 
              name="password" 
              label={t('users.password')} 
              rules={[{ required: true, message: t('users.requiredPassword') }]}
            >
              <Input.Password />
            </Form.Item>
          )}
          <Form.Item name="role" label={t('users.role')} rules={[{ required: true, message: t('users.requiredRole', 'Please select a role!') }]}>
            <Select placeholder={t('users.chooseRole', 'Select role')}>
              <Option value="ROLE_ADMIN">{t('role.admin', 'Administrator')}</Option>
              <Option value="ROLE_HEAD">{t('role.head', 'Head')}</Option>
              <Option value="ROLE_MANAGER">{t('role.manager', 'Manager')}</Option>
              <Option value="ROLE_EMPLOYEE">{t('role.employee', 'Employee')}</Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={handleCancel}>{t('common.cancel')}</Button>
              <Button type="primary" htmlType="submit">{t('common.confirm')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UsersPage;
