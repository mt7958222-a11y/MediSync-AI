import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UserManagement from './UserManagement.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    getUsers: vi.fn(),
    hospitals: vi.fn(),
    createUser: vi.fn(),
    updateUserStatus: vi.fn()
  }
}));

const mockUsers = [
  {
    id: 1,
    name: 'John Smith',
    email: 'john@example.com',
    role: 'PHARMACIST',
    active: true
  },
  {
    id: 2,
    name: 'Sarah Jones',
    email: 'sarah@example.com',
    role: 'FACILITY_MANAGER',
    active: false
  }
];

const mockHospitals = [
  { id: 101, name: 'City Hospital' },
  { id: 102, name: 'General Hospital' }
];

function setup() {
  return render(<UserManagement />);
}

async function waitForPage() {
  await screen.findByRole('heading', { name: 'User Management' });
}

function fillUserForm({
  name = 'Alex Brown',
  email = 'alex@example.com',
  password = 'password123',
  role = 'PHARMACIST',
  hospitalId = '101'
} = {}) {
  fireEvent.change(screen.getByPlaceholderText('Full name'), {
    target: { value: name }
  });

  fireEvent.change(screen.getByPlaceholderText('Email address'), {
    target: { value: email }
  });

  fireEvent.change(screen.getByPlaceholderText('Password'), {
    target: { value: password }
  });

  fireEvent.change(document.querySelector('select[name="role"]'), {
    target: { value: role }
  });

  if (role !== 'ADMIN') {
    fireEvent.change(document.querySelector('select[name="hospitalId"]'), {
      target: { value: hospitalId }
    });
  }
}
describe('UserManagement Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    api.getUsers.mockResolvedValue(mockUsers);
    api.hospitals.mockResolvedValue(mockHospitals);
    api.createUser.mockResolvedValue({});
    api.updateUserStatus.mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // -----------------------------
  // Loading and initial rendering
  // -----------------------------

  it('should display loading initially', () => {
    api.getUsers.mockReturnValue(new Promise(() => {}));

    setup();

    expect(screen.getByText('Loading users...')).toBeInTheDocument();
  });

  it('should render the User Management heading', async () => {
    setup();

    await waitForPage();

    expect(
      screen.getByRole('heading', { name: 'User Management' })
    ).toBeInTheDocument();
  });

  it('should display the page description', async () => {
    setup();

    await waitForPage();

    expect(
      screen.getByText(
        'Create accounts, assign roles and manage account access.'
      )
    ).toBeInTheDocument();
  });

  it('should display the Create New User section', async () => {
    setup();

    await waitForPage();

    expect(
      screen.getByRole('heading', { name: 'Create New User' })
    ).toBeInTheDocument();
  });

  it('should display the Registered Users section', async () => {
    setup();

    await waitForPage();

    expect(
      screen.getByRole('heading', { name: 'Registered Users' })
    ).toBeInTheDocument();
  });

  // -----------------------------
  // API data and user table
  // -----------------------------

  it('should call getUsers and hospitals on initial load', async () => {
    setup();

    await waitForPage();

    expect(api.getUsers).toHaveBeenCalledTimes(1);
    expect(api.hospitals).toHaveBeenCalledTimes(1);
  });

  it('should display registered users', async () => {
    setup();

    await waitForPage();

    expect(screen.getByText('John Smith')).toBeInTheDocument();
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
    expect(screen.getByText('Sarah Jones')).toBeInTheDocument();
    expect(screen.getByText('sarah@example.com')).toBeInTheDocument();
  });

  it('should display user roles', async () => {
    setup();

    await waitForPage();

    expect(screen.getByText('PHARMACIST')).toBeInTheDocument();
    expect(screen.getByText('FACILITY_MANAGER')).toBeInTheDocument();
  });

  it('should display Active and Inactive statuses', async () => {
    setup();

    await waitForPage();

    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('should display the user table headings', async () => {
    setup();

    await waitForPage();

    ['Name', 'Email', 'Role', 'Status', 'Action'].forEach((heading) => {
      expect(
        screen.getByText(heading, { selector: 'th' })
      ).toBeInTheDocument();
    });
  });

  it('should display the empty state when no users exist', async () => {
    api.getUsers.mockResolvedValue([]);

    setup();

    await waitForPage();

    expect(screen.getByText('No users found.')).toBeInTheDocument();
  });

  // -----------------------------
  // Hospital dropdown
  // -----------------------------

  it('should display available hospitals in the dropdown', async () => {
    setup();

    await waitForPage();

    expect(screen.getByRole('option', {
      name: 'City Hospital'
    })).toBeInTheDocument();

    expect(screen.getByRole('option', {
      name: 'General Hospital'
    })).toBeInTheDocument();
  });

  it('should initially select the Pharmacist role', async () => {
    setup();

    await waitForPage();

    const roleSelect = screen.getAllByRole('combobox')[0];

    expect(roleSelect).toHaveValue('PHARMACIST');
  });

  it('should hide the hospital dropdown when Administrator is selected', async () => {
    setup();

    await waitForPage();

    const roleSelect = screen.getAllByRole('combobox')[0];

    fireEvent.change(roleSelect, {
      target: { value: 'ADMIN' }
    });

    expect(screen.getAllByRole('combobox')).toHaveLength(1);
  });

  it('should show the hospital dropdown when changing from Administrator to Pharmacist', async () => {
    setup();

    await waitForPage();

    const roleSelect = screen.getAllByRole('combobox')[0];

    fireEvent.change(roleSelect, {
      target: { value: 'ADMIN' }
    });

    fireEvent.change(roleSelect, {
      target: { value: 'PHARMACIST' }
    });

    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  // -----------------------------
  // Create user form
  // -----------------------------

  it('should update form fields when entered', async () => {
    setup();

    await waitForPage();

    fireEvent.change(screen.getByPlaceholderText('Full name'), {
      target: { value: 'Alex Brown' }
    });

    fireEvent.change(screen.getByPlaceholderText('Email address'), {
      target: { value: 'alex@example.com' }
    });

    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'password123' }
    });

    expect(screen.getByPlaceholderText('Full name')).toHaveValue('Alex Brown');
    expect(screen.getByPlaceholderText('Email address')).toHaveValue(
      'alex@example.com'
    );
    expect(screen.getByPlaceholderText('Password')).toHaveValue('password123');
  });

  it('should create a user successfully', async () => {
    setup();

    await waitForPage();

    fillUserForm();

    fireEvent.click(screen.getByRole('button', { name: 'Create User' }));

    await waitFor(() => {
      expect(api.createUser).toHaveBeenCalledWith({
        name: 'Alex Brown',
        email: 'alex@example.com',
        password: 'password123',
        role: 'PHARMACIST',
        hospitalId: '101'
      });
    });

    expect(
      await screen.findByText('User created successfully.')
    ).toBeInTheDocument();
  });

  it('should reset the form after successful user creation', async () => {
    setup();

    await waitForPage();

    fillUserForm();

    fireEvent.click(screen.getByRole('button', { name: 'Create User' }));

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText('Full name')
      ).toHaveValue('');
    });

    expect(screen.getByPlaceholderText('Email address')).toHaveValue('');
    expect(screen.getByPlaceholderText('Password')).toHaveValue('');
  });

  it('should create an Administrator with hospitalId set to null', async () => {
    setup();

    await waitForPage();

    fireEvent.change(screen.getByPlaceholderText('Full name'), {
      target: { value: 'Admin User' }
    });

    fireEvent.change(screen.getByPlaceholderText('Email address'), {
      target: { value: 'admin@example.com' }
    });

    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'password123' }
    });

    fireEvent.change(screen.getAllByRole('combobox')[0], {
      target: { value: 'ADMIN' }
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create User' }));

    await waitFor(() => {
      expect(api.createUser).toHaveBeenCalledWith({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'password123',
        role: 'ADMIN',
        hospitalId: null
      });
    });
  });

  it('should show Creating while saving', async () => {
    let resolveCreate;

    api.createUser.mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve;
      })
    );

    setup();

    await waitForPage();

    fillUserForm();

    fireEvent.click(screen.getByRole('button', { name: 'Create User' }));

    expect(
      await screen.findByRole('button', { name: 'Creating...' })
    ).toBeDisabled();

    resolveCreate({});

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Create User' })
      ).toBeEnabled();
    });
  });

  it('should display an error when user creation fails', async () => {
    api.createUser.mockRejectedValue(new Error('Email already exists'));

    setup();

    await waitForPage();

    fillUserForm();

    fireEvent.click(screen.getByRole('button', { name: 'Create User' }));

    expect(
      await screen.findByText('Email already exists')
    ).toBeInTheDocument();
  });

  // -----------------------------
  // Refresh functionality
  // -----------------------------

  it('should refresh users when Refresh is clicked', async () => {
    setup();

    await waitForPage();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => {
      expect(api.getUsers).toHaveBeenCalledTimes(2);
      expect(api.hospitals).toHaveBeenCalledTimes(2);
    });
  });

  // -----------------------------
  // User status management
  // -----------------------------

  it('should deactivate an active user after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);

    setup();

    await waitForPage();

    fireEvent.click(screen.getAllByRole('button', {
      name: 'Deactivate'
    })[0]);

    expect(confirmSpy).toHaveBeenCalledWith('Deactivate John Smith?');

    await waitFor(() => {
      expect(api.updateUserStatus).toHaveBeenCalledWith(1, false);
    });

    expect(
      await screen.findByText('User deactivated successfully.')
    ).toBeInTheDocument();
  });

  it('should activate an inactive user after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    setup();

    await waitForPage();

    fireEvent.click(screen.getByRole('button', { name: 'Activate' }));

    await waitFor(() => {
      expect(api.updateUserStatus).toHaveBeenCalledWith(2, true);
    });

    expect(
      await screen.findByText('User activated successfully.')
    ).toBeInTheDocument();
  });

  it('should not update user status when confirmation is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    setup();

    await waitForPage();

    fireEvent.click(screen.getAllByRole('button', {
      name: 'Deactivate'
    })[0]);

    expect(api.updateUserStatus).not.toHaveBeenCalled();
  });

  it('should display an error when updating user status fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    api.updateUserStatus.mockRejectedValue(
      new Error('Unable to update status')
    );

    setup();

    await waitForPage();

    fireEvent.click(screen.getAllByRole('button', {
      name: 'Deactivate'
    })[0]);

    expect(
      await screen.findByText('Unable to update status')
    ).toBeInTheDocument();
  });

  // -----------------------------
  // Loading errors
  // -----------------------------

  it('should display an error when loading users fails', async () => {
    api.getUsers.mockRejectedValue(new Error('Unable to load users'));

    setup();

    expect(
      await screen.findByText('Unable to load users')
    ).toBeInTheDocument();
  });

  it('should display an error when loading hospitals fails', async () => {
    api.hospitals.mockRejectedValue(new Error('Hospital service unavailable'));

    setup();

    expect(
      await screen.findByText('Hospital service unavailable')
    ).toBeInTheDocument();
  });
});