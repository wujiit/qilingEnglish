const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../../server/index.php');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add /api/auth/password
const authProfileTarget = `    if ($requestUri === '/api/auth/profile' && $method === 'POST') {
        $userId = getAuthUserId($config);
        if (!$userId) respond(['code' => 401, 'message' => '未授权，请先登录', 'data' => null]);
        respond($authController->updateProfile($userId, $jsonBody));
    }`;

const authPasswordReplacement = `    if ($requestUri === '/api/auth/profile' && $method === 'POST') {
        $userId = getAuthUserId($config);
        if (!$userId) respond(['code' => 401, 'message' => '未授权，请先登录', 'data' => null]);
        respond($authController->updateProfile($userId, $jsonBody));
    }

    if ($requestUri === '/api/auth/password' && $method === 'POST') {
        $userId = getAuthUserId($config);
        if (!$userId) respond(['code' => 401, 'message' => '未授权，请先登录', 'data' => null]);
        respond($authController->updatePassword($userId, $jsonBody));
    }`;

content = content.replace(authProfileTarget, authPasswordReplacement);

// 2. Add /api/admin/user-create, user-delete, user-detail
const adminPasswordTarget = `        if ($requestUri === '/api/admin/user-password' && $method === 'POST') {
            respond($adminController->resetUserPassword($jsonBody));
        }`;

const adminReplacement = `        if ($requestUri === '/api/admin/user-password' && $method === 'POST') {
            respond($adminController->resetUserPassword($jsonBody));
        }

        if ($requestUri === '/api/admin/user-create' && $method === 'POST') {
            respond($adminController->createUser($jsonBody));
        }

        if ($requestUri === '/api/admin/user-delete' && $method === 'POST') {
            respond($adminController->deleteUser($jsonBody));
        }

        if ($requestUri === '/api/admin/user-detail' && $method === 'GET') {
            $targetId = (int)($_GET['user_id'] ?? 0);
            respond($adminController->getUserDetail($targetId));
        }`;

content = content.replace(adminPasswordTarget, adminReplacement);

fs.writeFileSync(filePath, content, 'utf8');
console.log('server/index.php updated successfully!');
