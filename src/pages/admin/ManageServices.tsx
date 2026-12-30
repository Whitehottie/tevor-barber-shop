import { useFeedback } from '../../components/ActionFeedback';
import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Service } from '../../data/types';
import { useApp } from '../../data/store';
import { Edit2Icon, CheckIcon, XIcon, PlusIcon, Trash2Icon, Ellipsis } from 'lucide-react';
import { isLegacyVetService } from '../../lib/bookingConstants';

export function ManageServices() {
  const { services, updateService, addService, deleteService } = useApp();
  const { run, error, confirmAction } = useFeedback();
  const [saving, setSaving] = useState(false);
  const shopServices = services.filter((s) => !isLegacyVetService(s.name));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    duration: 0,
    price: 0
  });
  const [newServiceForm, setNewServiceForm] = useState({
    name: '',
    duration: 30,
    price: 350,
    active: true
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const handleEdit = (service: Service) => {
    setEditingId(service.id);
    setEditForm({
      name: service.name,
      duration: service.duration,
      price: service.price
    });
  };
  const handleSave = async (id: string) => {
    if (!editForm.name.trim()) return error('Enter a service name.');
    setSaving(true);
    if (await run(() => updateService(id, editForm), 'Service updated.')) setEditingId(null);
    setSaving(false);
  };
  const toggleActive = (id: string, currentStatus: boolean) =>
    run(() => updateService(id, { active: !currentStatus }), currentStatus ? 'Service deactivated.' : 'Service activated.');

  const handleAddService = async () => {
    if (!newServiceForm.name.trim()) return error('Enter a service name.');
    setSaving(true);
    if (await run(() => addService(newServiceForm), 'Service added.')) {
      setNewServiceForm({
        name: '',
        duration: 30,
        price: 350,
        active: true
      });
      setShowAddForm(false);
    }
    setSaving(false);
  };
  const handleDeleteService = (service: Service) => confirmAction({
    title: 'Delete service?',
    message: `This will permanently delete ${service.name} from your services.`,
    label: 'Delete service',
    success: 'Service deleted.',
    action: () => deleteService(service.id)
  });
  return (
    <motion.div
      initial={{
        opacity: 0,
        y: 20
      }}
      animate={{
        opacity: 1,
        y: 0
      }}
      className="admin-page">

      <div className="admin-intro">
        <button
          onClick={() => setShowAddForm(!showAddForm)}>
          <PlusIcon aria-hidden="true" />
          Add Service
        </button>
      </div>

      {showAddForm && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Add New Service</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <input
              type="text"
              placeholder="Service Name"
              value={newServiceForm.name}
              onChange={(e) => setNewServiceForm({ ...newServiceForm, name: e.target.value })}
              className="px-4 py-2 border border-gray-300 rounded-lg"
            />
            <input
              type="number"
              placeholder="Duration (mins)"
              value={newServiceForm.duration}
              onChange={(e) => setNewServiceForm({ ...newServiceForm, duration: parseInt(e.target.value) || 0 })}
              className="px-4 py-2 border border-gray-300 rounded-lg"
            />
            <input
              type="number"
              placeholder="Price (₱)"
              value={newServiceForm.price}
              onChange={(e) => setNewServiceForm({ ...newServiceForm, price: parseInt(e.target.value) || 0 })}
              className="px-4 py-2 border border-gray-300 rounded-lg"
            />
            <div className="flex space-x-2">
              <button
                disabled={saving} onClick={handleAddService}
                className="flex-1 bg-green-500 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-600 transition"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setShowAddForm(false);
                  setNewServiceForm({ name: '', duration: 30, price: 350, active: true });
                }}
                className="flex-1 bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-semibold hover:bg-gray-400 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <table className="admin-service-list w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-sm uppercase tracking-wider border-b border-gray-200">
              <th className="px-4 py-3 font-medium">Service Name</th>
              <th className="px-4 py-3 font-medium">Duration (mins)</th>
              <th className="px-4 py-3 font-medium">Price (₱)</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {shopServices.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                  No services yet. Add your first service above.
                </td>
              </tr>
            )}
            {shopServices.map((service) =>
            <tr
              key={service.id}
              className={
              service.active ? 'hover:bg-gray-50' : 'bg-gray-50 opacity-75'
              }>
              
                {editingId === service.id ?
              <>
                    <td className="px-4 py-3">
                      <input
                    type="text"
                    aria-label="Service name" value={editForm.name}
                    onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      name: e.target.value
                    })
                    }
                    className="w-full px-2 py-1 border border-gray-300 rounded" />
                  
                    </td>
                    <td data-label="Minutes" className="px-4 py-3">
                      <input
                    type="number"
                    aria-label="Duration in minutes" value={editForm.duration}
                    onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      duration: parseInt(e.target.value)
                    })
                    }
                    className="w-20 px-2 py-1 border border-gray-300 rounded" />
                  
                    </td>
                    <td data-label="Price" className="px-4 py-3">
                      <input
                    type="number"
                    aria-label="Price" value={editForm.price}
                    onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      price: parseInt(e.target.value)
                    })
                    }
                    className="w-20 px-2 py-1 border border-gray-300 rounded" />
                  
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        Editing
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                    disabled={saving} onClick={() => handleSave(service.id)}
                    className="text-green-600 hover:text-green-800 mr-3">
                    
                        <CheckIcon className="h-5 w-5 inline" />
                      </button>
                      <button
                    onClick={() => setEditingId(null)}
                    className="text-red-600 hover:text-red-800">
                    
                        <XIcon className="h-5 w-5 inline" />
                      </button>
                    </td>
                  </> :

              <>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {service.name}
                    </td>
                    <td data-label="Duration" className="px-4 py-3 text-gray-600">
                      {service.duration} mins
                    </td>
                    <td data-label="Price" className="px-4 py-3 text-gray-600">
                      ₱{service.price}
                    </td>
                    <td className="px-4 py-3">
                      <button
                    onClick={() => toggleActive(service.id, service.active)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition ${service.active ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`}>
                    
                        {service.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end">
                        <details className="booking-menu">
                          <summary aria-label={`Actions for ${service.name}`}>
                            <Ellipsis aria-hidden="true" />
                          </summary>
                          <div>
                            <button type="button" onClick={() => handleEdit(service)}>
                              <Edit2Icon aria-hidden="true" />Edit
                            </button>
                            <button type="button" className="booking-delete"
                              onClick={event => {
                                event.currentTarget.closest('details')?.removeAttribute('open');
                                handleDeleteService(service);
                              }}>
                              <Trash2Icon aria-hidden="true" />Delete
                            </button>
                          </div>
                        </details>
                      </div>
                    </td>
                  </>
              }
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </motion.div>);

}
